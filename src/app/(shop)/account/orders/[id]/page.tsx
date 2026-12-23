import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cancelOrder } from "@/app/actions/orders";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { OrderBadge, OrderRoute } from "@/components/shop/order";
import { PaymentPanel } from "@/components/shop/payment-panel";
import { MARKET_NAMES, ProductImage } from "@/components/shop/product";
import { QuoteRows } from "@/components/shop/quote-rows";
import { Note, PageHead, Panel, Rows } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import type { Quote } from "@/lib/cart";
import { cny, date, kg, mnt } from "@/lib/format";
import type { Key } from "@/lib/i18n/messages";
import { getLocale, getT } from "@/lib/i18n/server";
import { paymentMethods } from "@/lib/payments/service";
import { supabaseServer } from "@/lib/supabase/server";

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/account/orders/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [t, locale, db, methods] = await Promise.all([getT(), getLocale(), supabaseServer(), paymentMethods()]);
  const { data: o } = await db.from("orders").select("*, items:order_items(*), history:order_status_history(to_status, note, created_at), delivery:order_delivery_details(*), shipment:shipments(*), payments(*), refunds(*)")
    .eq("id", id).eq("user_id", user.id).order("created_at", { referencedTable: "order_status_history" }).maybeSingle();
  if (!o) notFound();
  const cargo = o.cargo_snapshot as { company: string; method: string; price_per_kg_mnt: number; days_min: number; days_max: number; prepaid: boolean };
  const closed = o.status === "cancelled" || o.status === "refunded";
  const bought = o.items.filter((i) => i.purchased_at).length;
  return (
    <div className="space-y-6">
      <PageHead title={o.order_number} sub={date(o.created_at, true)}><OrderBadge status={o.status} t={t} /></PageHead>
      {closed ? <Note tone="danger">{t(`status.${o.status}`)}. {o.history.findLast((h) => h.to_status === o.status)?.note}</Note> : <Panel><OrderRoute status={o.status} history={o.history} t={t} /></Panel>}
      {!closed && o.status !== "awaiting_payment" && bought < o.items.length && <Note tone="info">{t("order.not_bought", { n: bought, total: o.items.length })}</Note>}
      {o.status === "awaiting_payment" && <PaymentPanel orderId={o.id} amount={o.payable_now_mnt} pending={o.payments.filter((p) => p.status === "pending")} methods={methods} t={t} />}
      {o.refunds.length > 0 && <Panel title={t("refund.title")}><Rows rows={o.refunds.map((r) => ({ k: t(`refund.${r.status}`), v: `${mnt(r.amount_mnt)}, ${date(r.completed_at ?? r.created_at)}` }))} /></Panel>}

      <Panel title={t("order.items")}><ul className="divide-y">{o.items.map((i) => (
        <li key={i.id} className="grid grid-cols-[4rem_1fr] gap-4 py-3 first:pt-0 last:pb-0"><ProductImage src={i.image_url} alt="" className="rounded-md" />
          <div className="space-y-1 text-sm"><p className="font-medium">{i.product_id ? <Link href={`/p/${i.product_id}`} className="hover:underline">{i.title}</Link> : i.title}</p>
            <p className="num text-muted-foreground">{MARKET_NAMES[i.marketplace_id]}{i.variant_name && ` · ${i.variant_name}`} · {cny(i.unit_price_cny)} × {i.quantity}</p>
            <p>{i.purchased_at ? t("order.item_bought", { date: date(i.purchased_at) }) : t("order.item_not_bought")}</p>
            <a href={i.product_url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1 text-primary hover:underline">{t("product.open_original")}<ExternalLink className="size-3.5" /></a></div></li>))}</ul></Panel>

      <div className="grid gap-6 md:grid-cols-2">
        <Panel title={t("checkout.total")}><QuoteRows q={{ ...o, fees: o.fees as Quote["fees"], domestic_shipping_unknown: false, cargo_prepaid: cargo.prepaid }} cargo locale={locale} t={t} /></Panel>
        <div className="space-y-6">
          <Panel title={t("order.shipping")}><Rows rows={[{ k: t("cargo.company"), v: cargo.company }, { k: t("cargo.method"), v: t(`method.${cargo.method}` as Key) }, { k: t("cargo.time"), v: t("cargo.days", { min: cargo.days_min, max: cargo.days_max }) },
            { k: t("ship.china_no"), v: o.shipment?.china_tracking_number ?? t("ship.not_yet") }, { k: t("ship.cargo_no"), v: o.shipment?.cargo_tracking_number ?? t("ship.not_yet") },
            o.shipment?.actual_weight_kg != null && { k: t("ship.weight"), v: kg(o.shipment.actual_weight_kg) }, o.shipment?.actual_cargo_cost_mnt != null && { k: t("ship.cost"), v: mnt(o.shipment.actual_cargo_cost_mnt) }]} /></Panel>
          {o.delivery && <Panel title={t("checkout.address")}><p className="text-sm">{o.delivery.recipient}, <span className="num">{o.delivery.phone}</span><br />{o.delivery.city}, {o.delivery.district}, {o.delivery.detail}</p></Panel>}
        </div>
      </div>
      <Panel title={t("order.history")}><Rows rows={o.history.toReversed().map((h) => ({ k: date(h.created_at, true), v: <>{t(`status.${h.to_status}`)}{h.note && <span className="block text-muted-foreground">{h.note}</span>}</> }))} /></Panel>
      <div className="flex flex-wrap items-center gap-5"><Link href={`/account/support?order=${o.id}`} className="text-sm text-primary hover:underline">{t("order.ask")}</Link>
        {o.status === "awaiting_payment" && <ActionForm action={cancelOrder} confirm={t("order.cancel_confirm")}><input type="hidden" name="order_id" value={o.id} /><Submit variant="destructive">{t("order.cancel")}</Submit></ActionForm>}</div>
    </div>
  );
}
