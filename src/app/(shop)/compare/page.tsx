import Link from "next/link";
import { MARKET_NAMES, ProductImage, ReviewLine, sellerRating, StatusBadge } from "@/components/shop/product";
import { Empty, PageHead } from "@/components/ui/misc";
import { getPricing, productsByIds } from "@/lib/catalogue";
import { cny, kg, mnt, productTitle } from "@/lib/format";
import { getLocale, getT } from "@/lib/i18n/server";
import { estimate } from "@/lib/pricing";
import { supabaseServer } from "@/lib/supabase/server";

export async function generateMetadata() { return { title: (await getT())("compare.title") }; }

export default async function Compare({ searchParams }: { searchParams: Promise<{ id?: string | string[] }> }) {
  const ids = [(await searchParams).id ?? []].flat().filter((x) => /^[0-9a-f-]{36}$/.test(x)).slice(0, 4);
  const [t, locale, pricing, db, products] = await Promise.all([getT(), getLocale(), getPricing(), supabaseServer(), productsByIds(ids)]);
  if (products.length < 2) return <div className="mx-auto max-w-3xl px-4 py-8"><PageHead title={t("compare.title")} /><Empty title={t("compare.pick_two")}><Link href="/account/saved" className="text-primary hover:underline">{t("account.saved")}</Link></Empty></div>;
  const { data } = await db.from("marketplace_products").select("id, specs").in("id", ids);
  const specs = new Map((data ?? []).map((d) => [d.id, new Map((d.specs as { name: string; value: string }[]).map((s) => [s.name, s.value]))]));
  const na = <span className="text-muted-foreground">{t("common.not_provided")}</span>;
  const rows: [string, (p: (typeof products)[number]) => React.ReactNode][] = [
    [t("product.status"), (p) => <StatusBadge status={p.effective_status} t={t} />], [t("product.original_price"), (p) => (p.price_cny != null ? cny(p.price_cny) : na)],
    [t("compare.delivered"), (p) => { const e = estimate(p, pricing, p.min_order_quantity); return e.delivered_mnt == null ? na : <>{mnt(e.delivered_mnt)}{!e.cargo_included && <span className="block text-muted-foreground">{t("assistant.delivered_no_cargo")}</span>}</>; }],
    [t("product.seller_rating"), (p) => sellerRating(p.seller) ?? na], [t("product.rating"), (p) => (p.rating != null ? `${p.rating}/5` : na)],
    [t("product.purchases"), (p) => p.purchase_count?.toLocaleString("en-US") ?? p.purchase_count_label ?? na], [t("product.weight"), (p) => (p.weight_kg != null ? kg(p.weight_kg) : na)],
    [t("reviews.title"), (p) => <ReviewLine p={p} locale={locale} t={t} />],
    ...[...new Set(products.flatMap((p) => [...(specs.get(p.id)?.keys() ?? [])]))].map((name): [string, (p: (typeof products)[number]) => React.ReactNode] => [name, (p) => specs.get(p.id)?.get(name) ?? na]),
  ];
  return (
    <div className="mx-auto max-w-6xl px-4 py-8"><PageHead title={t("compare.title")} />
      <div className="overflow-x-auto rounded-lg border bg-card"><table className="w-full min-w-160 table-fixed text-sm [&_td]:p-3 [&_td]:align-top [&_th]:p-3 [&_th]:text-left [&_th]:align-top">
        <thead><tr className="border-b"><td className="w-36" />{products.map((p) => <th key={p.id} scope="col"><Link href={`/p/${p.id}`} className="block space-y-2 hover:underline"><ProductImage src={p.images[0]} alt="" className="max-w-32 rounded-md" /><span className="block text-xs font-normal text-muted-foreground">{MARKET_NAMES[p.marketplace_id]}</span><span className="line-clamp-3 font-medium">{productTitle(p, locale)}</span></Link></th>)}</tr></thead>
        <tbody className="divide-y">{rows.map(([label, cell]) => <tr key={label}><th scope="row" className="font-normal text-muted-foreground">{label}</th>{products.map((p) => <td key={p.id} className="num">{cell(p)}</td>)}</tr>)}</tbody>
      </table></div></div>
  );
}
