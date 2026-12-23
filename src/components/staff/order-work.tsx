import { ExternalLink } from "lucide-react";
import { autoPurchase, recordPurchase, refreshAttempt, releaseAttempt, transitionOrder, updateShipment } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { FileUpload } from "@/components/forms/file-upload";
import { MARKET_NAMES, ProductImage } from "@/components/shop/product";
import { Check, Field, Input } from "@/components/ui/input";
import { Badge, Note, Panel, Rows } from "@/components/ui/misc";
import { cny, date, mnt } from "@/lib/format";
import type { T } from "@/lib/i18n/messages";
import { canAutoPurchase } from "@/lib/purchasing/service";
import { supabaseServer } from "@/lib/supabase/server";

export async function loadOrder(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const db = await supabaseServer();
  const { data } = await db.from("orders").select("*, items:order_items(*, confirmation:purchase_confirmations(*), attempts:purchase_attempts(*)), shipment:shipments(*), cargo:cargo_companies(name, china_warehouse_address), history:order_status_history(*)").eq("id", id).order("created_at", { referencedTable: "order_status_history" }).maybeSingle();
  if (!data) return null;
  const { data: next } = await db.from("order_transitions").select("to_status, actor").eq("from_status", data.status);
  return { ...data, next: next ?? [] };
}
export type WorkOrder = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;

/** Buying and shipping steps for one order. Deliberately shows no customer contact details. */
export async function OrderWork({ o, userId, admin, t }: { o: WorkOrder; userId: string; admin: boolean; t: T }) {
  const db = await supabaseServer();
  const proofs = new Map<string, string>();
  for (const i of o.items) if (i.confirmation?.proof_path) { const { data } = await db.storage.from("purchase-proofs").createSignedUrl(i.confirmation.proof_path, 600); if (data) proofs.set(i.id, data.signedUrl); }
  const steps = o.next.filter((n) => admin || n.actor === "agent");
  return (
    <div className="space-y-5">
      <Panel title={t("staff.send_to")}><Rows rows={[{ k: t("cargo.company"), v: o.cargo.name }, { k: t("staff.warehouse"), v: o.cargo.china_warehouse_address ?? t("staff.no_warehouse") }, { k: t("staff.mark"), v: o.order_number, strong: true }]} />{o.customer_note && <Note className="mt-3">{t("staff.customer_note")}: {o.customer_note}</Note>}</Panel>
      {o.items.map((i) => { const c = i.confirmation, live = i.attempts.find((a) => a.status !== "failed" && a.status !== "confirmed"); return (
        <Panel key={i.id} title={i.title}>
          <div className="grid gap-4 sm:grid-cols-[8rem_1fr]"><ProductImage src={i.image_url} alt="" className="rounded-md" />
            <div className="space-y-3"><Rows rows={[{ k: t("product.marketplace"), v: MARKET_NAMES[i.marketplace_id] }, i.title_original && { k: t("staff.original_title"), v: i.title_original }, i.variant_name && { k: t("product.variant"), v: i.variant_name }, { k: t("product.quantity"), v: i.quantity, strong: true }, { k: t("staff.expected_price"), v: cny(i.unit_price_cny) }]} />
              <a href={i.product_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-10 items-center gap-1.5 font-medium text-primary hover:underline">{t("staff.open_and_check")}<ExternalLink className="size-4" /></a></div></div>
          <div className="mt-4 border-t pt-4">
            {c ? <><Badge tone="success">{t("status.purchased")}</Badge><Rows className="mt-2" rows={[{ k: t("staff.order_no"), v: c.marketplace_order_number }, { k: t("staff.paid_price"), v: `${cny(c.actual_unit_price_cny)} × ${i.quantity}` }, { k: t("quote.domestic"), v: cny(c.actual_shipping_cny) }, { k: t("history.date"), v: date(c.created_at, true) }, { k: t("staff.method"), v: t(c.method === "api" ? "staff.method_api" : "staff.method_agent") }, proofs.has(i.id) && { k: t("staff.proof"), v: <a className="text-primary underline" href={proofs.get(i.id)} target="_blank" rel="noopener noreferrer">{t("staff.view")}</a> }]} /></>
              : live ? <Note tone="warning" className="space-y-3"><p>{t(live.status === "submitted" ? "staff.attempt_submitted" : "staff.attempt_unknown")}</p><div className="flex flex-wrap gap-2"><ActionForm action={refreshAttempt}><input type="hidden" name="attempt_id" value={live.id} /><Submit size="sm">{t("staff.attempt_check")}</Submit></ActionForm>{admin && <ActionForm action={releaseAttempt} confirm={t("staff.release_confirm")}><input type="hidden" name="attempt_id" value={live.id} /><Submit size="sm" variant="destructive">{t("staff.release")}</Submit></ActionForm>}</div></Note>
                : o.status !== "purchasing" ? <p className="text-sm text-muted-foreground">{t("order.item_not_bought")}</p>
                  : <div className="space-y-5">
                    {canAutoPurchase(i.marketplace_id) && <ActionForm action={autoPurchase} confirm={t("staff.auto_confirm", { price: cny(i.unit_price_cny * i.quantity) })}><input type="hidden" name="item_id" value={i.id} /><Submit variant="outline">{t("staff.auto_buy")}</Submit></ActionForm>}
                    <ActionForm action={recordPurchase} className="grid gap-4 sm:grid-cols-2"><input type="hidden" name="item_id" value={i.id} />
                      <h3 className="sm:col-span-2">{t("staff.record")}</h3>
                      <Field label={t("staff.order_no")}><Input name="number" required minLength={4} maxLength={80} autoComplete="off" /></Field><Field label={t("staff.paid_price")} hint={t("staff.per_unit")}><Input name="price" type="number" step="0.01" min="0.01" required /></Field>
                      <Field label={`${t("quote.domestic")} (¥)`}><Input name="shipping" type="number" step="0.01" min="0" /></Field><Field label={t("staff.note")}><Input name="note" maxLength={500} /></Field>
                      <Field label={t("staff.proof")} hint={t("staff.proof_hint")} className="sm:col-span-2"><FileUpload bucket="purchase-proofs" folder={userId} name="proof" accept="image/jpeg,image/png,image/webp,application/pdf" required /></Field>
                      <Check name="checked" required label={t("staff.i_bought")} className="sm:col-span-2" /><Submit className="justify-self-start">{t("staff.save_purchase")}</Submit></ActionForm></div>}
          </div></Panel>); })}
      {o.shipment && !["awaiting_payment", "payment_received", "awaiting_purchasing"].includes(o.status) && <Panel title={t("order.shipping")}><ActionForm key={o.shipment.updated_at} action={updateShipment} className="grid gap-4 sm:grid-cols-2"><input type="hidden" name="order_id" value={o.id} />
        <Field label={t("ship.china_no")}><Input name="china" defaultValue={o.shipment.china_tracking_number ?? ""} maxLength={80} /></Field><Field label={t("ship.cargo_no")}><Input name="cargo" defaultValue={o.shipment.cargo_tracking_number ?? ""} maxLength={80} /></Field>
        <Field label={`${t("ship.weight")} (кг)`}><Input name="weight" type="number" step="0.001" min="0" defaultValue={o.shipment.actual_weight_kg ?? ""} /></Field><Field label={`${t("ship.cost")} (₮)`}><Input name="cost" type="number" step="1" min="0" defaultValue={o.shipment.actual_cargo_cost_mnt ?? ""} /></Field><Submit className="justify-self-start">{t("common.save")}</Submit></ActionForm></Panel>}
      {steps.length > 0 && <Panel title={t("staff.next_step")}><div className="space-y-3">{steps.map((s) => <ActionForm key={s.to_status} action={transitionOrder} className="flex flex-wrap gap-2"><input type="hidden" name="order_id" value={o.id} /><input type="hidden" name="to" value={s.to_status} /><Submit>{t(`status.${s.to_status}`)}</Submit><Input name="note" aria-label={t("staff.note_visible")} placeholder={t("staff.note_visible")} className="min-w-40 flex-1" maxLength={500} /></ActionForm>)}</div></Panel>}
      <Panel title={t("order.history")}><Rows rows={o.history.toReversed().map((h) => ({ k: date(h.created_at, true), v: <>{t(`status.${h.to_status}`)}{h.note && <span className="block text-muted-foreground">{h.note}</span>}</> }))} /></Panel>
      <p className="num text-sm text-muted-foreground">{t("quote.payable")}: {mnt(o.payable_now_mnt)}</p>
    </div>
  );
}
