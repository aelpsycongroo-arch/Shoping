import { errorCode, logError } from "@/lib/errors";
import { qpayConfigured, verifyCallback } from "@/lib/payments/qpay";
import { verifyQPay } from "@/lib/payments/service";

/** QPay calls this when an invoice changes. It is only a prompt: verifyQPay asks QPay what was really paid. */
async function handle(req: Request) {
  const p = new URL(req.url).searchParams;
  const id = p.get("payment") ?? "", sig = p.get("sig") ?? "";
  if (!qpayConfigured()) return new Response("NOT CONFIGURED", { status: 503 });
  if (!/^[0-9a-f-]{36}$/.test(id) || !verifyCallback(id, sig)) return new Response("INVALID", { status: 403 });
  try {
    await verifyQPay(id);
    return new Response("SUCCESS");
  } catch (e) {
    logError("webhook.qpay", e, { payment: id, code: errorCode(e) });
    return new Response("RETRY", { status: 500 });
  }
}
export { handle as GET, handle as POST };
