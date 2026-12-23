import Link from "next/link";
import { confirmTransfer, requestRefund } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Field, Input } from "@/components/ui/input";
import { Badge, Panel, Rows } from "@/components/ui/misc";
import type { Database } from "@/lib/database.types";
import { date, mnt } from "@/lib/format";
import type { T } from "@/lib/i18n/messages";

type P = Database["public"]["Tables"]["payments"]["Row"] & { refunds: { amount_mnt: number; status: string }[]; order: { order_number: string } | null };
export function PaymentCard({ p, t }: { p: P; t: T }) {
  const left = p.amount_mnt - p.refunds.filter((r) => r.status !== "rejected").reduce((s, r) => s + r.amount_mnt, 0);
  return <Panel title={mnt(p.amount_mnt)} action={<Badge tone={p.status === "paid" ? "success" : p.status === "pending" ? "warning" : "neutral"}>{t(`payment.${p.status}`)}</Badge>}>
    <Rows rows={[{ k: t("order.number"), v: <Link href={`/admin/orders/${p.order_id}`} className="text-primary hover:underline">{p.order?.order_number}</Link> }, { k: t("staff.method"), v: p.provider === "qpay" ? "QPay" : t("pay.bank") }, { k: t("pay.reference"), v: p.reference }, { k: t("history.date"), v: date(p.paid_at ?? p.created_at, true) }, p.provider_payment_id && { k: t("staff.bank_ref"), v: p.provider_payment_id }]} />
    {p.status === "pending" && p.provider === "bank_transfer" && <ActionForm action={confirmTransfer} confirm={t("staff.confirm_transfer_ask")} className="mt-4 space-y-3 border-t pt-4"><input type="hidden" name="payment_id" value={p.id} /><p className="text-sm text-muted-foreground">{t("staff.transfer_hint")}</p>
      <Field label={t("staff.bank_ref")}><Input name="reference" required minLength={3} maxLength={120} /></Field><Field label={`${t("staff.received_amount")} (₮)`}><Input name="amount" type="number" min="1" required /></Field><Submit>{t("staff.confirm_transfer")}</Submit></ActionForm>}
    {p.status === "paid" && left > 0 && <details className="mt-4 border-t pt-3"><summary className="text-sm text-primary">{t("staff.refund_start")}</summary><ActionForm action={requestRefund} className="mt-3 space-y-3"><input type="hidden" name="payment_id" value={p.id} /><Field label={`${t("pay.amount")} (₮)`}><Input name="amount" type="number" min="1" max={left} defaultValue={left} required /></Field><Field label={t("staff.reason")}><Input name="reason" required maxLength={500} /></Field><Submit variant="outline">{t("staff.refund_start")}</Submit></ActionForm></details>}
  </Panel>;
}
