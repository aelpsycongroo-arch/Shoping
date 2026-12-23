import Link from "next/link";
import { redirect } from "next/navigation";
import { AddressForm } from "@/components/shop/address-form";
import { CheckoutForm } from "@/components/shop/checkout-form";
import { QuoteRows } from "@/components/shop/quote-rows";
import { Badge, Empty, Note, PageHead, Panel } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { getCart, getQuote } from "@/lib/cart";
import { getCargo } from "@/lib/catalogue";
import { kg, mnt, productTitle } from "@/lib/format";
import type { Key } from "@/lib/i18n/messages";
import { getLocale, getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

export async function generateMetadata() { return { title: (await getT())("checkout.title") }; }

export default async function Checkout({ searchParams }: { searchParams: Promise<{ rate?: string }> }) {
  const user = await requireUser("/checkout");
  const [t, locale, items, cargo, db, sp] = await Promise.all([getT(), getLocale(), getCart(), getCargo(), supabaseServer(), searchParams]);
  if (!items.length) redirect("/cart");
  const [{ data: addresses }, { data: profile }] = await Promise.all([
    db.from("user_addresses").select("*").order("is_default", { ascending: false }).order("created_at"),
    db.from("profiles").select("preferred_cargo_rate_id").eq("id", user.id).single(),
  ]);
  // Only offer companies that accept everything in the cart.
  const categories = items.map((i) => i.product.category_id);
  const options = cargo.filter((c) => !c.supported_category_ids.length || categories.every((x) => x && c.supported_category_ids.includes(x))).flatMap((c) => c.rates.map((r) => ({ c, r })));
  const chosen = options.find((o) => o.r.id === sp.rate) ?? options.find((o) => o.r.id === profile?.preferred_cargo_rate_id);
  const { quote, error } = await getQuote(items.map((i) => i.id), chosen?.r.id);
  const blocked = !quote || quote.problems.length > 0;
  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <PageHead title={t("checkout.title")} />
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <div className="space-y-6">
          <Panel title={t("checkout.cargo")}>
            {!options.length ? <Empty title={t(cargo.length ? "checkout.no_cargo_fits" : "cargo.none")}>{t("checkout.no_cargo_hint")}</Empty> : (
              <ul className="space-y-2">{options.map(({ c, r }) => (
                <li key={r.id}><Link href={`/checkout?rate=${r.id}`} replace scroll={false} aria-current={r.id === chosen?.r.id ? "true" : undefined}
                  className={cn("flex flex-wrap items-center justify-between gap-x-6 gap-y-1 rounded-md border px-4 py-3 hover:border-primary", r.id === chosen?.r.id && "border-primary bg-accent")}>
                  <span><span className="font-medium">{c.name}</span> <Badge>{t(`method.${r.method}` as Key)}</Badge><span className="num block text-sm text-muted-foreground">{t("cargo.days", { min: r.days_min, max: r.days_max })}{r.min_weight_kg > 0 && `, ${t("cargo.min", { kg: kg(r.min_weight_kg) })}`}</span></span>
                  <span className="num font-medium">{t("cargo.per_kg", { price: mnt(r.price_per_kg_mnt) })}</span></Link></li>))}</ul>
            )}
          </Panel>
          {!addresses?.length ? <Panel title={t("checkout.address")}><AddressForm next={`/checkout${chosen ? `?rate=${chosen.r.id}` : ""}`} t={t} /></Panel> : null}
          <Panel title={t("checkout.items")}>
            <ul className="divide-y text-sm">{items.map((i) => { const l = quote?.lines.find((x) => x.item_id === i.id); return (
              <li key={i.id} className="flex justify-between gap-4 py-2.5"><span>{productTitle(i.product, locale)}{i.variant && <span className="text-muted-foreground"> · {i.variant.name}</span>} × {i.quantity}{l?.problem && <span className="block text-destructive">{t(`error.${l.problem}` as Key)}</span>}</span><span className="num shrink-0">{mnt(l?.line_mnt)}</span></li>); })}</ul>
          </Panel>
        </div>
        <Panel title={t("checkout.total")} className="self-start lg:sticky lg:top-4">
          {quote ? <QuoteRows q={quote} locale={locale} t={t} cargo={Boolean(chosen)} /> : <Note tone="warning">{t(`error.${error}` as Key)}</Note>}
          {quote && chosen && !quote.cargo_prepaid && <p className="mt-3 text-sm text-muted-foreground">{t("checkout.cargo_on_arrival")}</p>}
          <div className="mt-5 border-t pt-5">
            {blocked ? <Note tone="warning">{t("cart.blocked")} <Link href="/cart" className="font-medium underline">{t("nav.cart")}</Link></Note>
              : !chosen ? <Note tone="info">{t("error.cargo_required")}</Note>
                : !addresses?.length ? <Note tone="info">{t("error.address_required")}</Note>
                  : <CheckoutForm key={`${chosen.r.id}:${quote.payable_now_mnt}`} itemIds={items.map((i) => i.id)} rateId={chosen.r.id} payable={quote.payable_now_mnt} addresses={addresses.map((a) => ({ id: a.id, label: `${a.recipient}, ${a.phone}: ${a.city}, ${a.district}, ${a.detail}` }))} />}
          </div>
        </Panel>
      </div>
    </div>
  );
}
