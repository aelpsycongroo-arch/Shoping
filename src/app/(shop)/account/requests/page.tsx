import Link from "next/link";
import { MARKET_NAMES } from "@/components/shop/product";
import { Button } from "@/components/ui/button";
import { Badge, Empty, PageHead } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { date, productTitle } from "@/lib/format";
import { getLocale, getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Requests() {
  const user = await requireUser("/account/requests");
  const [t, locale, db] = await Promise.all([getT(), getLocale(), supabaseServer()]);
  const { data } = await db.from("sourcing_requests").select("*, product:marketplace_products(id, title_original, title_mn, title_en)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(100);
  return <><PageHead title={t("account.requests")} sub={t("request.sub")} />{!data?.length ? <Empty title={t("request.none")}><p>{t("request.none_hint")}</p><Button asChild><Link href="/search">{t("nav.search")}</Link></Button></Empty> : <ul className="divide-y rounded-lg border bg-card">{data.map((r) => (
    <li key={r.id} className="space-y-1.5 p-4"><div className="flex flex-wrap items-center gap-2"><Badge>{MARKET_NAMES[r.marketplace_id]}</Badge><Badge tone={r.status === "quoted" ? "success" : r.status === "declined" ? "danger" : "warning"}>{t(`request.${r.status}`)}</Badge><span className="num ml-auto text-sm text-muted-foreground">{date(r.created_at, true)}</span></div>
      {r.product ? <Link href={`/p/${r.product.id}`} className="font-medium text-primary hover:underline">{productTitle(r.product, locale)}</Link> : <p className="text-sm break-all text-muted-foreground">{r.url}</p>}
      {r.agent_note && <p className="text-sm">{t("request.agent_says")}: {r.agent_note}</p>}</li>))}</ul>}</>;
}
