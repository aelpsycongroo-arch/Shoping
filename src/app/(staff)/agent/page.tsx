import Link from "next/link";
import { claimOrder } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { OrderBadge } from "@/components/shop/order";
import { MARKET_NAMES } from "@/components/shop/product";
import { Empty, PageHead, Table } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import { cny, date } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

const SELECT = "id, order_number, status, created_at, items_total_cny, items:order_items(title, marketplace_id, quantity, purchased_at)" as const;
export default async function Queue() {
  const user = await requireRole("agent", "/agent");
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  const [{ data: free }, { data: mine }] = await Promise.all([
    db.from("orders").select(SELECT).eq("status", "awaiting_purchasing").or(`assigned_agent_id.is.null,assigned_agent_id.eq.${user.id}`).order("created_at").limit(100),
    db.from("orders").select(SELECT).eq("assigned_agent_id", user.id).not("status", "in", "(awaiting_purchasing,delivered,cancelled,refunded)").order("updated_at").limit(200),
  ]);
  const cells = (o: NonNullable<typeof mine>[number]) => <><td className="min-w-52">{o.items.map((i, n) => <span key={n} className="line-clamp-1">{MARKET_NAMES[i.marketplace_id]}: {i.title} × {i.quantity}</span>)}</td><td className="num whitespace-nowrap">{cny(o.items_total_cny)}</td></>;
  return <div className="space-y-8"><PageHead title={t("staff.queue")} />
    <section><h2 className="mb-3">{t("staff.to_buy")}</h2>{!free?.length ? <Empty title={t("staff.nothing_to_buy")} /> : <Table head={[t("order.number"), t("order.items"), t("quote.items_cny"), ""]}>{free.map((o) => <tr key={o.id}><td className="whitespace-nowrap font-medium">{o.order_number}<span className="num block font-normal text-muted-foreground">{date(o.created_at, true)}</span></td>{cells(o)}<td><ActionForm action={claimOrder}><input type="hidden" name="order_id" value={o.id} /><Submit size="sm">{t("staff.claim")}</Submit></ActionForm></td></tr>)}</Table>}</section>
    <section><h2 className="mb-3">{t("staff.mine")}</h2>{!mine?.length ? <Empty title={t("staff.none_mine")} /> : <Table head={[t("order.number"), t("order.items"), t("quote.items_cny"), t("order.status")]}>{mine.map((o) => <tr key={o.id}><td><Link href={`/agent/orders/${o.id}`} className="font-medium text-primary hover:underline">{o.order_number}</Link></td>{cells(o)}<td><OrderBadge status={o.status} t={t} /></td></tr>)}</Table>}</section></div>;
}
