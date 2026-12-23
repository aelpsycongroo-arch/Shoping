import { ProductImage } from "@/components/shop/product";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Empty, PageHead } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { getPricing, productsByIds } from "@/lib/catalogue";
import { cny, mnt, productTitle } from "@/lib/format";
import { getLocale, getT } from "@/lib/i18n/server";
import { estimate } from "@/lib/pricing";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Saved() {
  await requireUser("/account/saved");
  const [t, locale, pricing, db] = await Promise.all([getT(), getLocale(), getPricing(), supabaseServer()]);
  const { data } = await db.from("saved_products").select("product_id").order("created_at", { ascending: false }).limit(100);
  const products = await productsByIds((data ?? []).map((x) => x.product_id));
  return <><PageHead title={t("account.saved")} sub={products.length > 1 ? t("saved.hint") : undefined} />{!products.length ? <Empty title={t("saved.none")}>{t("saved.none_hint")}</Empty> : (
    <form action="/compare"><ul className="divide-y rounded-lg border bg-card">{products.map((p) => { const title = productTitle(p, locale); return (
      <li key={p.id} className="flex items-center gap-4 p-3"><input type="checkbox" name="id" value={p.id} aria-label={t("saved.select", { name: title })} className="size-5 shrink-0 accent-primary" />
        <ProductImage src={p.images[0]} alt="" className="w-16 shrink-0 rounded-md" /><Link href={`/p/${p.id}`} className="min-w-0 flex-1 hover:underline"><span className="line-clamp-2">{title}</span></Link>
        <span className="num text-right font-medium">{mnt(estimate(p, pricing).item_mnt)}<span className="block text-sm font-normal text-muted-foreground">{cny(p.price_cny)}</span></span></li>); })}</ul>
      {products.length > 1 && <Button type="submit" className="mt-4">{t("compare.title")}</Button>}</form>)}</>;
}
