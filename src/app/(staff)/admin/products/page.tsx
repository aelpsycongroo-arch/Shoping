import Link from "next/link";
import { Pager } from "@/components/pager";
import { MARKET_NAMES, StatusBadge } from "@/components/shop/product";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Empty, PageHead, Table } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import { cny, date, productTitle } from "@/lib/format";
import { getLocale, getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

const SIZE = 50;
export default async function Products({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireRole("admin", "/admin/products");
  const sp = await searchParams, page = Math.max(1, Number(sp.page) || 1), term = (sp.q ?? "").replace(/[,()"%*\\]/g, " ").trim().slice(0, 80);
  const [t, locale, db] = await Promise.all([getT(), getLocale(), supabaseServer()]);
  let q = db.from("marketplace_products").select("id, marketplace_id, title_original, title_mn, title_en, price_cny, source, effective_status, last_fetched_at, price_verified_at", { count: "exact" });
  if (term) q = q.or(["title_original", "title_mn", "title_en", "external_id"].map((c) => `${c}.ilike.%${term}%`).join(","));
  const { data, count } = await q.order("last_fetched_at", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  return <><PageHead title={t("staff.products")} sub={t("staff.count", { n: count ?? 0 })}><Button asChild><Link href="/agent/quote">{t("staff.add_product")}</Link></Button></PageHead><form className="mb-4 flex max-w-md gap-2"><Input name="q" defaultValue={sp.q} aria-label={t("nav.search")} placeholder={t("nav.search")} /><Button type="submit" variant="outline">{t("composer.submit_search")}</Button></form>
    {!data?.length ? <Empty title={t("search.empty")} /> : <Table head={[t("history.product"), t("product.marketplace"), t("product.original_price"), t("product.price_verified"), t("product.status"), ""]}>{data.map((p) => <tr key={p.id}><td className="min-w-52"><Link href={`/p/${p.id}`} className="line-clamp-2 hover:underline">{productTitle(p, locale)}</Link></td><td>{MARKET_NAMES[p.marketplace_id]}<span className="block text-muted-foreground">{p.source}</span></td><td className="num">{cny(p.price_cny)}</td><td className="num whitespace-nowrap">{date(p.price_verified_at, true)}</td><td><StatusBadge status={p.effective_status} t={t} /></td><td><Link href={`/agent/quote?product=${p.id}`} className="text-primary hover:underline">{t("staff.recheck")}</Link></td></tr>)}</Table>}<Pager page={page} pages={Math.ceil((count ?? 0) / SIZE)} params={{ q: sp.q }} t={t} /></>;
}
