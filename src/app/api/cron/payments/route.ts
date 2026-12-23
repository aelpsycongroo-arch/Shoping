import { timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";
import { logError, unwrap } from "@/lib/errors";
import { qpayConfigured } from "@/lib/payments/qpay";
import { verifyQPay } from "@/lib/payments/service";
import { supabaseAdmin } from "@/lib/supabase/admin";

export const maxDuration = 120;

/** Catches payments whose callback never arrived. Also checks cancelled payments, so late money is refunded rather than lost. */
export async function GET(req: Request) {
  const secret = env().CRON_SECRET;
  const given = Buffer.from(req.headers.get("authorization") ?? ""), expected = Buffer.from(`Bearer ${secret}`);
  if (!secret || given.length !== expected.length || !timingSafeEqual(given, expected)) return new Response("Unauthorized", { status: 401 });
  if (!qpayConfigured()) return Response.json({ skipped: "qpay not configured" });
  const rows = unwrap(await supabaseAdmin().from("payments").select("id").eq("provider", "qpay").in("status", ["pending", "cancelled"])
    .not("provider_invoice_id", "is", null).gte("created_at", new Date(Date.now() - 3 * 86_400_000).toISOString()).order("created_at", { ascending: false }).limit(200));
  const tally: Record<string, number> = {};
  for (const { id } of rows) {
    const r = await verifyQPay(id).catch((e) => { logError("cron.payments", e, { payment: id }); return "error"; });
    tally[r] = (tally[r] ?? 0) + 1;
  }
  return Response.json({ checked: rows.length, tally });
}
