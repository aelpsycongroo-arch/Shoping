import "server-only";
import type { Json } from "@/lib/database.types";
import { AppError, logError, unwrap } from "@/lib/errors";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { checkInvoice, createInvoice, qpayConfigured } from "./qpay";

export type BankTransfer = { enabled: boolean; bank: string; account_number: string; account_name: string };

export async function paymentMethods() {
  const { data } = await (await supabaseServer()).from("admin_settings").select("value").eq("key", "bank_transfer").maybeSingle();
  const bank = data?.value as BankTransfer | undefined;
  return { qpay: qpayConfigured(), bank: bank?.enabled && bank.account_number ? bank : null };
}

export async function startPayment(orderId: string, provider: "qpay" | "bank_transfer") {
  const methods = await paymentMethods();
  if (provider === "qpay" ? !methods.qpay : !methods.bank) throw new AppError("payment_unavailable");
  const pay = unwrap(await (await supabaseServer()).rpc("create_payment", { p_order_id: orderId, p_provider: provider }));
  if (provider === "qpay" && !pay.provider_invoice_id) {
    const invoice = await createInvoice({ id: pay.id, reference: pay.reference, amount_mnt: pay.amount_mnt, user_id: pay.user_id, description: pay.reference });
    const { data } = await supabaseAdmin().from("payments").update({
      provider_invoice_id: invoice.invoice_id, checkout: { qr_image: invoice.qr_image, short_url: invoice.qPay_shortUrl, urls: invoice.urls } as Json,
    }).eq("id", pay.id).is("provider_invoice_id", null).select("id");
    // Two tabs raced: the other invoice is already on record and this one is never shown.
    if (!data?.length) logError("payments.duplicate_invoice", new Error("discarded a second invoice"), { payment: pay.id });
  }
  return pay.id;
}

export type VerifyResult = "paid" | "already_paid" | "refund_due" | "amount_mismatch" | "not_paid";

/** Safe to call any number of times: from the webhook, the customer's "check" button, or the hourly job. */
export async function verifyQPay(paymentId: string): Promise<VerifyResult> {
  const db = supabaseAdmin();
  const { data: pay } = await db.from("payments").select("id, status, provider, provider_invoice_id").eq("id", paymentId).maybeSingle();
  if (!pay || pay.provider !== "qpay") throw new AppError("not_found");
  if (pay.status === "paid" || pay.status === "refunded") return "already_paid";
  if (!pay.provider_invoice_id) return "not_paid";
  const paid = await checkInvoice(pay.provider_invoice_id);
  if (!paid) return "not_paid";
  const result = unwrap(await db.rpc("confirm_provider_payment", {
    p_payment_id: pay.id, p_provider_payment_id: paid.paymentId, p_amount: paid.amount, p_payload: { source: "qpay" },
  })) as VerifyResult;
  if (result === "amount_mismatch" || result === "refund_due") logError(`payments.${result}`, new Error("needs staff attention"), { payment: pay.id });
  return result;
}
