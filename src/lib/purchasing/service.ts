import "server-only";
import { z } from "zod";
import type { Json } from "@/lib/database.types";
import { env } from "@/lib/env";
import { AppError, logError, unwrap } from "@/lib/errors";
import { gatewayFor } from "@/lib/marketplace/registry";
import { isMarketplace, type Marketplace } from "@/lib/marketplace/types";
import { supabaseAdmin } from "@/lib/supabase/admin";

const purchaseSchema = z.object({
  status: z.enum(["submitted", "confirmed", "failed"]), marketplace_order_number: z.string().nullish(),
  unit_price_cny: z.number().positive().nullish(), shipping_cny: z.number().nonnegative().nullish(), message: z.string().nullish(),
});

export const canAutoPurchase = (m: string) => isMarketplace(m) && env().GATEWAY_PURCHASING.includes(m) && gatewayFor(m) !== null;

async function finish(attemptId: string, raw: unknown) {
  const r = purchaseSchema.safeParse(raw);
  // Unreadable answer: money may have been spent, so treat it as unknown rather than failed.
  const d = r.success ? r.data : null;
  const incomplete = d?.status === "confirmed" && (!d.marketplace_order_number || !d.unit_price_cny);
  const status = !d || incomplete ? "unknown" : d.status;
  unwrap(await supabaseAdmin().rpc("finish_purchase_attempt", {
    p_attempt_id: attemptId, p_status: status, p_reference: d?.marketplace_order_number ?? null, p_unit_price: d?.unit_price_cny ?? null,
    p_shipping: d?.shipping_cny ?? 0, p_detail: { message: d?.message ?? null } as Json,
  } as never));
  return status;
}

/** Caller must already have checked that `actorId` may act on this order. */
export async function submitPurchase(orderItemId: string, actorId: string) {
  const db = supabaseAdmin();
  const item = unwrap(await db.from("order_items").select("*, product:marketplace_products(external_id)").eq("id", orderItemId).maybeSingle());
  if (!item?.product || !canAutoPurchase(item.marketplace_id)) throw new AppError("auto_purchase_unavailable");
  const attempt = unwrap(await db.rpc("begin_purchase_attempt", { p_order_item_id: item.id, p_provider: "gateway", p_actor: actorId }));
  let raw: unknown;
  try {
    raw = await gatewayFor(item.marketplace_id as Marketplace)!.post("/v1/purchases", {
      product_id: item.product.external_id, sku_id: item.variant_external_id, quantity: item.quantity,
      max_unit_price_cny: item.unit_price_cny, client_reference: attempt,
    }, { headers: { "Idempotency-Key": attempt }, retry: false, timeoutMs: 45_000 });
  } catch (e) {
    logError("purchasing.submit", e, { attempt });
    raw = null;
  }
  return finish(attempt, raw);
}

export async function refreshPurchase(attemptId: string) {
  const a = unwrap(await supabaseAdmin().from("purchase_attempts").select("id, status, item:order_items(marketplace_id)").eq("id", attemptId).maybeSingle());
  if (!a || !["submitting", "submitted", "unknown"].includes(a.status)) throw new AppError("not_found");
  const gw = isMarketplace(a.item.marketplace_id) ? gatewayFor(a.item.marketplace_id) : null;
  if (!gw) throw new AppError("auto_purchase_unavailable");
  return finish(a.id, await gw.post("/v1/purchases/status", { client_reference: a.id }));
}
