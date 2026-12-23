import { notFound } from "next/navigation";
import { adminCancel, assignAgent } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { OrderBadge } from "@/components/shop/order";
import { QuoteRows } from "@/components/shop/quote-rows";
import { loadOrder, OrderWork } from "@/components/staff/order-work";
import { PaymentCard } from "@/components/staff/payment-card";
import { Input, Select } from "@/components/ui/input";
import { PageHead, Panel } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import type { Quote } from "@/lib/cart";
import { date } from "@/lib/format";
import { getLocale, getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRole("admin", `/admin/orders/${id}`);
  const [t, locale, db, o] = await Promise.all([getT(), getLocale(), supabaseServer(), loadOrder(id)]);
  if (!o) notFound();
  const [{ data: d }, { data: payments }, { data: agents }] = await Promise.all([db.from("order_delivery_details").select("*").eq("order_id", id).maybeSingle(), db.from("payments").select("*, refunds(*), order:orders(order_number)").eq("order_id", id).order("created_at"), db.from("purchasing_agents").select("user_id, display_name").eq("is_active", true)]);
  const cancellable = ["awaiting_payment", "payment_received", "awaiting_purchasing", "purchasing", "purchased", "seller_preparing"].includes(o.status);
  return <><PageHead title={o.order_number} sub={date(o.created_at, true)}><OrderBadge status={o.status} t={t} /></PageHead>
    <div className="grid gap-5 xl:grid-cols-[1fr_22rem]"><OrderWork o={o} userId={user.id} admin t={t} />
      <div className="space-y-5">{d && <Panel title={t("staff.customer")}><p className="text-sm">{d.recipient}, <span className="num">{d.phone}</span><br />{d.city}, {d.district}, {d.detail}</p></Panel>}
        <Panel title={t("checkout.total")}><QuoteRows q={{ ...o, fees: o.fees as Quote["fees"], domestic_shipping_unknown: false, cargo_prepaid: (o.cargo_snapshot as { prepaid: boolean }).prepaid }} cargo locale={locale} t={t} /></Panel>
        {payments?.map((p) => <PaymentCard key={p.id} p={p} t={t} />)}
        <Panel title={t("staff.assign")}><ActionForm key={o.assigned_agent_id} action={assignAgent} className="flex gap-2"><input type="hidden" name="order_id" value={o.id} /><span className="flex-1"><Select name="agent_id" aria-label={t("staff.assign")} defaultValue={o.assigned_agent_id ?? ""}><option value="">{t("staff.unassign")}</option>{agents?.map((a) => <option key={a.user_id} value={a.user_id}>{a.display_name}</option>)}</Select></span><Submit variant="outline">{t("common.save")}</Submit></ActionForm></Panel>
        {cancellable && <Panel title={t("order.cancel")}><p className="mb-3 text-sm text-muted-foreground">{t("staff.cancel_hint")}</p><ActionForm action={adminCancel} confirm={t("order.cancel_confirm")} className="space-y-3"><input type="hidden" name="order_id" value={o.id} /><Input name="reason" required maxLength={500} aria-label={t("staff.reason_visible")} placeholder={t("staff.reason_visible")} /><Submit variant="destructive">{t("order.cancel")}</Submit></ActionForm></Panel>}
      </div></div></>;
}
