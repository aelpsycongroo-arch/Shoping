import Link from "next/link";
import { declineRequest } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { MARKET_NAMES } from "@/components/shop/product";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge, Empty, Note, PageHead } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import { date } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Requests({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await requireRole("agent", "/agent/requests");
  const [t, db, sp] = await Promise.all([getT(), supabaseServer(), searchParams]);
  const { data } = await db.from("sourcing_requests").select("*").eq("status", "open").order("created_at").limit(100);
  return <><PageHead title={t("account.requests")} sub={t("staff.requests_sub")} />{sp.saved && <Note tone="success" className="mb-4">{t("common.saved")}</Note>}{!data?.length ? <Empty title={t("staff.no_requests")} /> : <ul className="space-y-4">{data.map((r) => (
    <li key={r.id} className="space-y-3 rounded-lg border bg-card p-4"><div className="flex items-center gap-3"><Badge>{MARKET_NAMES[r.marketplace_id]}</Badge>{r.product_id && <Badge tone="info">{t("staff.recheck")}</Badge>}<span className="num ml-auto text-sm text-muted-foreground">{date(r.created_at, true)}</span></div>
      <a href={r.url} target="_blank" rel="noopener noreferrer" className="block text-sm break-all text-primary hover:underline">{r.url}</a>{r.note && <p className="text-sm">{r.note}</p>}
      <div className="flex flex-wrap items-start gap-3"><Button asChild size="sm"><Link href={`/agent/quote?request=${r.id}`}>{t("staff.enter_price")}</Link></Button>
        <ActionForm action={declineRequest} className="flex flex-1 flex-wrap gap-2"><input type="hidden" name="request_id" value={r.id} /><Input name="note" required maxLength={1000} aria-label={t("staff.decline_reason")} placeholder={t("staff.decline_reason")} className="h-9 min-w-48 flex-1 sm:h-9" /><Submit size="sm" variant="destructive">{t("staff.decline")}</Submit></ActionForm></div></li>))}</ul>}</>;
}
