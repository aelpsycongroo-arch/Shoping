import { checkPayment, pay } from "@/app/actions/orders";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Empty, Panel, Rows } from "@/components/ui/misc";
import { mnt } from "@/lib/format";
import type { T } from "@/lib/i18n/messages";
import type { BankTransfer } from "@/lib/payments/service";

type Payment = { id: string; provider: string; reference: string; amount_mnt: number; checkout: unknown };
type Checkout = { qr_image?: string; short_url?: string; urls?: { name?: string | null; description?: string | null; link: string }[] } | null;
/** Bank app links use their own schemes (khanbank://…). Script-like schemes are never rendered. */
const safeLink = (u: string) => /^[a-z][a-z0-9+.-]*:/i.test(u) && !/^(javascript|data|vbscript|blob|file):/i.test(u);

export function PaymentPanel({ orderId, amount, pending, methods, t }: { orderId: string; amount: number; pending: Payment[]; methods: { qpay: boolean; bank: BankTransfer | null }; t: T }) {
  const qpay = pending.find((p) => p.provider === "qpay" && p.checkout), bank = pending.find((p) => p.provider === "bank_transfer");
  const c = qpay?.checkout as Checkout;
  const start = (provider: "qpay" | "bank_transfer", label: string) => <ActionForm action={pay}><input type="hidden" name="order_id" value={orderId} /><input type="hidden" name="provider" value={provider} /><Submit size="lg" variant={provider === "qpay" || !methods.qpay ? "default" : "outline"}>{label}</Submit></ActionForm>;
  if (!methods.qpay && !methods.bank && !bank) return <Empty title={t("pay.none")}>{t("pay.none_hint")}</Empty>;
  return (
    <Panel title={t("pay.title", { amount: mnt(amount) })}>
      <div className="space-y-6">
        {(!qpay && methods.qpay || !bank && methods.bank) && <div className="flex flex-wrap gap-3">{!qpay && methods.qpay && start("qpay", t("pay.qpay"))}{!bank && methods.bank && start("bank_transfer", t("pay.bank"))}</div>}
        {qpay && <div className="space-y-4">
          <p>{t("pay.qpay_how")}</p>
          <div className="flex flex-wrap gap-6">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {c?.qr_image && <img src={`data:image/png;base64,${c.qr_image}`} alt={t("pay.qr")} width={200} height={200} className="rounded-md border bg-white p-2" />}
            {c?.urls && <ul className="grid flex-1 grid-cols-2 content-start gap-2 text-sm sm:grid-cols-3">{c.urls.filter((u) => safeLink(u.link)).map((u) => <li key={u.link}><a href={u.link} className="flex min-h-11 items-center rounded-md border border-input px-3 hover:bg-accent">{u.description || u.name}</a></li>)}</ul>}
          </div>
          <ActionForm action={checkPayment}><input type="hidden" name="order_id" value={orderId} /><input type="hidden" name="payment_id" value={qpay.id} /><Submit>{t("pay.check")}</Submit></ActionForm></div>}
        {bank && methods.bank && <div className="space-y-3"><p>{t("pay.bank_how")}</p>
          <Rows className="border-y" rows={[{ k: t("pay.bank_name"), v: methods.bank.bank }, { k: t("pay.account"), v: methods.bank.account_number }, { k: t("pay.account_name"), v: methods.bank.account_name }, { k: t("pay.amount"), v: mnt(bank.amount_mnt) }, { k: t("pay.reference"), v: bank.reference, strong: true }]} />
          <p className="text-sm text-muted-foreground">{t("pay.bank_wait")}</p></div>}
      </div>
    </Panel>
  );
}
