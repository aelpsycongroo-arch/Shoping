import Link from "next/link";
import { updateCartItem } from "@/app/actions/shop";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { MARKET_NAMES, ProductImage } from "@/components/shop/product";
import { QuoteRows } from "@/components/shop/quote-rows";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge, Empty, Note, PageHead, Panel } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { getCart, getQuote } from "@/lib/cart";
import { cny, mnt, productTitle } from "@/lib/format";
import type { Key } from "@/lib/i18n/messages";
import { getLocale, getT } from "@/lib/i18n/server";

export async function generateMetadata() { return { title: (await getT())("nav.cart") }; }

export default async function CartPage() {
  await requireUser("/cart");
  const [t, locale, items] = await Promise.all([getT(), getLocale(), getCart()]);
  if (!items.length) return <div className="mx-auto max-w-4xl px-4 py-8"><PageHead title={t("nav.cart")} /><Empty title={t("cart.empty")}><Button asChild><Link href="/search">{t("cart.browse")}</Link></Button></Empty></div>;
  const { quote, error } = await getQuote(items.map((i) => i.id));
  const line = new Map(quote?.lines.map((l) => [l.item_id, l]));
  const blocked = !quote || quote.problems.length > 0;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PageHead title={t("nav.cart")} />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <ul className="divide-y rounded-lg border bg-card">
          {items.map((i) => { const l = line.get(i.id); return (
            <li key={i.id} className="grid grid-cols-[5rem_1fr] gap-4 p-4">
              <Link href={`/p/${i.product.id}`}><ProductImage src={i.variant?.image_url ?? i.product.images[0]} alt="" className="rounded-md" /></Link>
              <div className="space-y-2">
                <Badge>{MARKET_NAMES[i.product.marketplace_id]}</Badge>
                <h2 className="font-sans text-base font-medium"><Link href={`/p/${i.product.id}`} className="hover:underline">{productTitle(i.product, locale)}</Link></h2>
                {i.variant && <p className="text-sm text-muted-foreground">{i.variant.name}</p>}
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div className="flex items-end gap-2">
                    <ActionForm action={updateCartItem} className="flex items-end gap-2"><input type="hidden" name="id" value={i.id} /><Input key={i.quantity} type="number" name="quantity" min={i.product.min_order_quantity} max={999} defaultValue={i.quantity} aria-label={t("product.quantity")} className="w-20" /><Submit variant="outline">{t("cart.update")}</Submit></ActionForm>
                    <ActionForm action={updateCartItem}><input type="hidden" name="id" value={i.id} /><input type="hidden" name="quantity" value="0" /><Submit variant="ghost">{t("common.remove")}</Submit></ActionForm>
                  </div>
                  <p className="num text-right"><span className="font-semibold">{mnt(l?.line_mnt)}</span><span className="block text-sm text-muted-foreground">{cny(l?.unit_price_cny)} × {i.quantity}</span></p>
                </div>
                {l?.problem && <Note tone="warning">{t(`error.${l.problem}` as Key)} <Link href={`/p/${i.product.id}`} className="font-medium underline">{t("cart.fix")}</Link></Note>}
              </div>
            </li>); })}
        </ul>
        <Panel title={t("cart.summary")} className="self-start lg:sticky lg:top-4">
          {quote ? <QuoteRows q={quote} locale={locale} t={t} cargo={false} /> : <Note tone="warning">{t(`error.${error}` as Key)}</Note>}
          <p className="my-4 text-sm text-muted-foreground">{t("cart.cargo_next")}</p>
          {blocked ? <Note tone="warning">{t("cart.blocked")}</Note> : <Button asChild size="lg" className="w-full"><Link href="/checkout">{t("cart.checkout")}</Link></Button>}
        </Panel>
      </div>
    </div>
  );
}
