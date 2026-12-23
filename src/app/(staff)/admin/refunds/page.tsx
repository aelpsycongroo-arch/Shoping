import Link from "next/link";
import { completeRefund } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Input } from "@/components/ui/input";
import { Badge, Empty, PageHead, Table } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import { date, mnt } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Refunds() {
  await requireRole("admin", "/admin/refunds");
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  // Enum order puts pending first.
  const { data } = await db.from("refunds").select("*, order:orders(order_number), payment:payments(provider, provider_payment_id)").order("status").order("created_at", { ascending: false }).limit(200);
  return <><PageHead title={t("refund.title")} sub={t("staff.refund_sub")} />{!data?.length ? <Empty title={t("staff.none_here")} /> : <Table head={[t("order.number"), t("pay.amount"), t("staff.reason"), t("staff.method"), t("order.status")]}>{data.map((r) => <tr key={r.id}><td><Link href={`/admin/orders/${r.order_id}`} className="font-medium text-primary hover:underline">{r.order?.order_number}</Link><span className="num block text-muted-foreground">{date(r.created_at, true)}</span></td><td className="num whitespace-nowrap">{mnt(r.amount_mnt)}</td><td className="min-w-40">{r.reason}</td><td>{r.payment?.provider === "qpay" ? "QPay" : t("pay.bank")}<span className="block text-muted-foreground">{r.payment?.provider_payment_id}</span></td>
    <td className="min-w-64">{r.status === "pending" ? <ActionForm action={completeRefund} className="flex gap-2"><input type="hidden" name="refund_id" value={r.id} /><Input name="reference" required minLength={3} maxLength={120} aria-label={t("staff.refund_ref")} placeholder={t("staff.refund_ref")} /><Submit>{t("staff.refund_done")}</Submit></ActionForm> : <><Badge tone={r.status === "completed" ? "success" : "neutral"}>{t(`refund.${r.status}`)}</Badge> {r.provider_reference}</>}</td></tr>)}</Table>}</>;
}
