import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { fetchJson } from "@/lib/marketplace/http";

const tokenSchema = z.object({ access_token: z.string(), expires_in: z.number() });
const invoiceSchema = z.object({
  invoice_id: z.string(), qr_text: z.string().optional(), qr_image: z.string().optional(), qPay_shortUrl: z.string().optional(),
  urls: z.array(z.object({ name: z.string().nullish(), description: z.string().nullish(), logo: z.string().nullish(), link: z.string() })).default([]),
});
export type QPayInvoice = z.infer<typeof invoiceSchema>;
const checkSchema = z.object({
  rows: z.array(z.object({
    payment_id: z.union([z.string(), z.number()]).transform(String), payment_status: z.string(),
    payment_amount: z.coerce.number(), payment_currency: z.string().default("MNT"),
  })).default([]),
});

export const qpayConfigured = () => {
  const e = env();
  return Boolean(e.QPAY_BASE_URL && e.QPAY_USERNAME && e.QPAY_PASSWORD && e.QPAY_INVOICE_CODE && e.PAYMENT_CALLBACK_SECRET);
};

let token: { value: string; expires: number } | undefined;
async function accessToken() {
  if (token && token.expires > Date.now() + 60_000) return token.value;
  const e = env();
  const r = tokenSchema.parse(await fetchJson("qpay", `${e.QPAY_BASE_URL}/v2/auth/token`, {
    method: "POST", retry: true, headers: { Authorization: `Basic ${Buffer.from(`${e.QPAY_USERNAME}:${e.QPAY_PASSWORD}`).toString("base64")}` },
  }));
  // Published SDKs disagree on whether expires_in is a duration or a unix timestamp. Accept both.
  const expires = r.expires_in > 1_000_000_000 ? r.expires_in * 1000 : Date.now() + r.expires_in * 1000;
  token = { value: r.access_token, expires };
  return r.access_token;
}

async function call(path: string, body: object, retry: boolean) {
  return fetchJson("qpay", env().QPAY_BASE_URL + path, {
    method: "POST", retry, headers: { Authorization: `Bearer ${await accessToken()}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
}

/** QPay does not sign callbacks, so we sign the callback address ourselves. */
export function signCallback(paymentId: string) {
  const secret = env().PAYMENT_CALLBACK_SECRET;
  if (!secret) throw new AppError("payment_unavailable");
  return createHmac("sha256", secret).update(`qpay:${paymentId}`).digest("hex");
}
export function verifyCallback(paymentId: string, sig: string) {
  const expected = Buffer.from(signCallback(paymentId));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

export async function createInvoice(p: { id: string; reference: string; amount_mnt: number; user_id: string; description: string }): Promise<QPayInvoice> {
  const e = env();
  const callback = new URL("/api/webhooks/qpay", e.NEXT_PUBLIC_SITE_URL);
  callback.searchParams.set("payment", p.id);
  callback.searchParams.set("sig", signCallback(p.id));
  return invoiceSchema.parse(await call("/v2/invoice", {
    invoice_code: e.QPAY_INVOICE_CODE, sender_invoice_no: p.reference, invoice_receiver_code: p.user_id.slice(0, 8),
    invoice_description: p.description, amount: p.amount_mnt, callback_url: callback.toString(),
  }, false));
}

/** Asks QPay what was actually paid. This, not the callback, is what counts. */
export async function checkInvoice(invoiceId: string): Promise<{ paymentId: string; amount: number } | null> {
  const r = checkSchema.parse(await call("/v2/payment/check", { object_type: "INVOICE", object_id: invoiceId, offset: { page_number: 1, page_limit: 100 } }, true));
  const paid = r.rows.filter((x) => x.payment_status === "PAID" && x.payment_currency === "MNT");
  return paid.length ? { paymentId: paid[0].payment_id, amount: paid.reduce((s, x) => s + x.payment_amount, 0) } : null;
}
