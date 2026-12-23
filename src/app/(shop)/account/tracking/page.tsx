import Link from "next/link";
import { OrderRoute } from "@/components/shop/order";
import { Empty, PageHead, Panel, Rows } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Tracking() {
  const user = await requireUser("/account/tracking");
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  const { data } = await db.from("orders").select("id, order_number, status, cargo_snapshot, shipment:shipments(china_tracking_number, cargo_tracking_number), history:order_status_history(to_status, created_at)").eq("user_id", user.id)
    .not("status", "in", "(draft,awaiting_payment,delivered,cancelled,refunded)").order("created_at", { ascending: false }).order("created_at", { referencedTable: "order_status_history" }).limit(50);
  return <><PageHead title={t("account.tracking")} />{!data?.length ? <Empty title={t("ship.none")}>{t("ship.none_hint")}</Empty> : <div className="space-y-5">{data.map((o) => (
    <Panel key={o.id} title={<Link href={`/account/orders/${o.id}`} className="hover:underline">{o.order_number}</Link>} action={<span className="text-sm text-muted-foreground">{(o.cargo_snapshot as { company: string }).company}</span>}>
      <OrderRoute status={o.status} history={o.history} t={t} /><Rows className="mt-5 border-t" rows={[{ k: t("ship.china_no"), v: o.shipment?.china_tracking_number ?? t("ship.not_yet") }, { k: t("ship.cargo_no"), v: o.shipment?.cargo_tracking_number ?? t("ship.not_yet") }]} /></Panel>))}</div>}</>;
}
