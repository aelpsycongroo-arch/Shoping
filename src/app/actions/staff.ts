"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { parseForm, run, type ActionState } from "@/lib/action";
import { actionUser, getRoles, type Roles } from "@/lib/auth";
import { AppError, unwrap } from "@/lib/errors";
import type { Json } from "@/lib/database.types";
import { MARKETPLACES } from "@/lib/marketplace/types";
import { parseMarketplaceUrl } from "@/lib/marketplace/url";
import { refreshPurchase, submitPurchase } from "@/lib/purchasing/service";
import { supabaseServer } from "@/lib/supabase/server";
import { STATUSES } from "@/lib/order-status";

/** The database checks the role again on every call; this check gives a clear answer early and guards the service-role paths. */
async function staff(role: keyof Roles) {
  const user = await actionUser();
  if (!(await getRoles())[role]) throw new AppError("forbidden");
  return { user, db: await supabaseServer() };
}
const optNum = z.preprocess((v) => (v === "" || v == null ? null : v), z.coerce.number().nonnegative().nullable());
const optText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const uuid = z.uuid();
const on = z.literal("on").optional().transform(Boolean);
const refresh = () => { revalidatePath("/agent", "layout"); revalidatePath("/admin", "layout"); };

// ---------------------------------------------------------------- purchasing agents
export async function claimOrder(_: ActionState, fd: FormData) {
  return run("claimOrder", async () => {
    const { db } = await staff("agent");
    const { order_id } = parseForm(z.object({ order_id: uuid }), fd);
    unwrap(await db.rpc("claim_order", { p_order_id: order_id }));
    refresh();
    redirect(`/agent/orders/${order_id}`);
  });
}

export async function recordPurchase(_: ActionState, fd: FormData) {
  return run("recordPurchase", async () => {
    const { db } = await staff("agent");
    const v = parseForm(z.object({ item_id: uuid, number: z.string().trim().min(4).max(80), price: z.coerce.number().positive(), shipping: optNum, proof: z.string(), note: optText(500), checked: z.literal("on") }), fd);
    if (!v.proof) throw new AppError("proof_required");
    unwrap(await db.rpc("record_purchase", { p_order_item_id: v.item_id, p_marketplace_order_number: v.number, p_actual_unit_price_cny: v.price, p_actual_shipping_cny: v.shipping ?? 0, p_proof_path: v.proof, p_note: v.note ?? undefined }));
    refresh();
    return "staff.purchase_recorded";
  });
}

export async function autoPurchase(_: ActionState, fd: FormData) {
  return run("autoPurchase", async () => {
    const { user, db } = await staff("agent");
    const { item_id } = parseForm(z.object({ item_id: uuid }), fd);
    // submitPurchase uses the service role, so ownership has to be established here.
    const { data } = await db.from("order_items").select("order:orders!inner(assigned_agent_id)").eq("id", item_id).maybeSingle();
    if (!data || (data.order.assigned_agent_id !== user.id && !(await getRoles()).admin)) throw new AppError("forbidden");
    const status = await submitPurchase(item_id, user.id);
    refresh();
    return `staff.auto_${status}`;
  });
}

export async function refreshAttempt(_: ActionState, fd: FormData) {
  return run("refreshAttempt", async () => {
    const { db } = await staff("agent");
    const { attempt_id } = parseForm(z.object({ attempt_id: uuid }), fd);
    const { data } = await db.from("purchase_attempts").select("id").eq("id", attempt_id).maybeSingle(); // RLS: own orders or admin
    if (!data) throw new AppError("not_found");
    const status = await refreshPurchase(attempt_id);
    refresh();
    return `staff.auto_${status}`;
  });
}

export async function releaseAttempt(_: ActionState, fd: FormData) {
  return run("releaseAttempt", async () => {
    const { db } = await staff("admin");
    unwrap(await db.rpc("admin_release_attempt", { p_attempt_id: parseForm(z.object({ attempt_id: uuid }), fd).attempt_id }));
    refresh();
    return "common.saved";
  });
}

export async function transitionOrder(_: ActionState, fd: FormData) {
  return run("transitionOrder", async () => {
    const { db } = await staff("agent");
    const v = parseForm(z.object({ order_id: uuid, to: z.enum(STATUSES), note: optText(500) }), fd);
    unwrap(await db.rpc("transition_order", { p_order_id: v.order_id, p_to: v.to, p_note: v.note ?? undefined }));
    refresh();
    return "staff.status_changed";
  });
}

export async function updateShipment(_: ActionState, fd: FormData) {
  return run("updateShipment", async () => {
    const { db } = await staff("agent");
    const v = parseForm(z.object({ order_id: uuid, china: optText(80), cargo: optText(80), weight: optNum, cost: optNum }), fd);
    unwrap(await db.rpc("update_shipment", { p_order_id: v.order_id, p_china_tracking: v.china ?? "", p_cargo_tracking: v.cargo ?? "", p_weight: (v.weight || null) as number, p_cost: v.cost as number }));
    refresh();
    return "common.saved";
  });
}

export async function saveQuote(_: ActionState, fd: FormData) {
  return run("saveQuote", async () => {
    const { db } = await staff("agent");
    const v = parseForm(z.object({
      request_id: z.union([z.literal("").transform(() => undefined), uuid]).optional(), url: z.string().trim().max(2000), title_original: z.string().trim().min(1).max(1000), title_mn: optText(1000),
      images: z.string().max(8000), price_cny: z.coerce.number().positive().max(9_999_999), domestic_shipping_cny: optNum, weight_kg: optNum, category_id: optText(40), min_order_quantity: z.coerce.number().int().min(1).max(100_000),
      seller_id: optText(300), seller_name: optText(300), seller_rating: optNum, seller_scale: optNum, sold: optText(60), specs: z.string().max(20_000), variants: z.string().max(60_000), agent_note: optText(1000), checked: z.literal("on"),
    }), fd);
    const link = parseMarketplaceUrl(v.url);
    // Short links have no product id; the agent opens them and pastes the full address.
    if (!link?.externalId) throw new AppError("full_link_required");
    const variants = z.array(z.object({ external_id: z.string().max(300).nullish(), name: z.string().trim().min(1).max(300), price_cny: z.number().positive().nullable(), stock: z.number().int().nonnegative().nullable() })).max(300).safeParse(JSON.parse(v.variants || "[]"));
    if (!variants.success) throw new AppError("invalid_input");
    const images = v.images.split(/\s+/).filter(Boolean);
    if (images.some((u) => !/^https:\/\/\S+$/.test(u))) throw new AppError("image_links");
    const id = unwrap(await db.rpc("agent_save_product", { p_request_id: v.request_id, p: {
      marketplace_id: link.marketplace, external_id: link.externalId, url: link.url, title_original: v.title_original, title_mn: v.title_mn, images, price_cny: v.price_cny,
      domestic_shipping_cny: v.domestic_shipping_cny, weight_kg: v.weight_kg || null, category_id: v.category_id, min_order_quantity: v.min_order_quantity, purchase_count_label: v.sold, agent_note: v.agent_note,
      seller: v.seller_name || v.seller_id ? { external_id: v.seller_id ?? `name:${v.seller_name}`, name: v.seller_name, rating: v.seller_rating, rating_scale: v.seller_rating == null ? null : v.seller_scale ?? 5 } : null,
      specs: v.specs.split("\n").flatMap((l) => { const m = l.match(/^\s*([^:：]+)[:：]\s*(.+)$/); return m ? [{ name: m[1].trim(), value: m[2].trim() }] : []; }),
      variants: variants.data.map((x) => ({ ...x, external_id: x.external_id || `name:${x.name}` })),
    } as Json as never }));
    refresh();
    redirect(v.request_id ? "/agent/requests?saved=1" : `/p/${id}`);
  });
}

export async function declineRequest(_: ActionState, fd: FormData) {
  return run("declineRequest", async () => {
    const { db } = await staff("agent");
    const v = parseForm(z.object({ request_id: uuid, note: z.string().trim().max(1000) }), fd);
    unwrap(await db.rpc("agent_decline_request", { p_request_id: v.request_id, p_note: v.note }));
    refresh();
    redirect("/agent/requests?saved=1");
  });
}

// ---------------------------------------------------------------- admin: orders
export async function bulkOrders(_: ActionState, fd: FormData) {
  return run("bulkOrders", async () => {
    const { db } = await staff("admin");
    const v = parseForm(z.object({ "id[]": z.array(uuid).min(1).max(100).optional(), op: z.string() }), fd);
    if (!v["id[]"]) throw new AppError("nothing_selected");
    const [kind, value] = v.op.split(":");
    let failed = 0;
    for (const id of v["id[]"]) {
      const { error } = kind === "assign" ? await db.rpc("admin_assign_agent", { p_order_id: id, p_agent_id: (value || null) as string })
        : await db.rpc("transition_order", { p_order_id: id, p_to: z.enum(STATUSES).parse(value) });
      if (error) failed++;
    }
    refresh();
    if (failed) throw new AppError(failed === v["id[]"].length ? "bulk_none" : "bulk_some");
    return "common.saved";
  });
}

export async function assignAgent(_: ActionState, fd: FormData) {
  return run("assignAgent", async () => {
    const { db } = await staff("admin");
    const v = parseForm(z.object({ order_id: uuid, agent_id: z.union([z.literal("").transform(() => null), uuid]) }), fd);
    unwrap(await db.rpc("admin_assign_agent", { p_order_id: v.order_id, p_agent_id: v.agent_id as string }));
    refresh();
    return "common.saved";
  });
}

export async function adminCancel(_: ActionState, fd: FormData) {
  return run("adminCancel", async () => {
    const { db } = await staff("admin");
    const v = parseForm(z.object({ order_id: uuid, reason: z.string().trim().max(500) }), fd);
    if (!v.reason) throw new AppError("reason_required");
    unwrap(await db.rpc("cancel_order", { p_order_id: v.order_id, p_reason: v.reason }));
    refresh();
    return "order.cancelled";
  });
}

// ---------------------------------------------------------------- admin: money
export async function confirmTransfer(_: ActionState, fd: FormData) {
  return run("confirmTransfer", async () => {
    const { db } = await staff("admin");
    const v = parseForm(z.object({ payment_id: uuid, reference: z.string().trim().max(120), amount: z.coerce.number().positive() }), fd);
    const r = unwrap(await db.rpc("admin_confirm_bank_transfer", { p_payment_id: v.payment_id, p_bank_reference: v.reference, p_amount: v.amount }));
    refresh();
    if (r === "amount_mismatch") throw new AppError("amount_mismatch");
    return `pay.result_${r}`;
  });
}
export async function requestRefund(_: ActionState, fd: FormData) {
  return run("requestRefund", async () => {
    const { db } = await staff("admin");
    const v = parseForm(z.object({ payment_id: uuid, amount: z.coerce.number().positive(), reason: z.string().trim().max(500) }), fd);
    unwrap(await db.rpc("admin_request_refund", { p_payment_id: v.payment_id, p_amount: v.amount, p_reason: v.reason }));
    refresh();
    return "common.saved";
  });
}
export async function completeRefund(_: ActionState, fd: FormData) {
  return run("completeRefund", async () => {
    const { db } = await staff("admin");
    const v = parseForm(z.object({ refund_id: uuid, reference: z.string().trim().max(120) }), fd);
    unwrap(await db.rpc("admin_complete_refund", { p_refund_id: v.refund_id, p_reference: v.reference }));
    refresh();
    return "common.saved";
  });
}

// ---------------------------------------------------------------- admin: configuration (RLS allows admins only; triggers audit)
export async function saveCargoCompany(_: ActionState, fd: FormData) {
  return run("saveCargoCompany", async () => {
    const { db } = await staff("admin");
    const { id, "supported_category_ids[]": cats, ...v } = parseForm(z.object({ id: z.union([z.literal(""), uuid]).optional(), name: z.string().trim().min(1).max(120), logo_url: optText(500), phone: optText(60), email: optText(200), website: z.union([z.literal("").transform(() => null), z.url({ protocol: /^https?$/ })]), china_warehouse_address: optText(500), mongolia_address: optText(500), "supported_category_ids[]": z.array(z.string()).optional(), is_active: on }), fd);
    const row = { ...v, supported_category_ids: cats ?? [] };
    if (id) unwrap(await db.from("cargo_companies").update(row).eq("id", id));
    else { const c = unwrap(await db.from("cargo_companies").insert(row).select("id").single()); refresh(); redirect(`/admin/cargo/${c.id}`); }
    refresh(); revalidatePath("/", "layout");
    return "common.saved";
  });
}
export async function saveCargoRate(_: ActionState, fd: FormData) {
  return run("saveCargoRate", async () => {
    const { db } = await staff("admin");
    const { id, ...row } = parseForm(z.object({ id: z.union([z.literal(""), uuid]).optional(), company_id: uuid, method: z.enum(["air", "rail", "road", "sea_rail"]), price_per_kg_mnt: z.coerce.number().int().nonnegative(), min_weight_kg: z.coerce.number().nonnegative(), days_min: z.coerce.number().int().nonnegative(), days_max: z.coerce.number().int().nonnegative(), is_active: on }), fd);
    unwrap(id ? await db.from("cargo_rates").update(row).eq("id", id) : await db.from("cargo_rates").insert(row));
    refresh(); revalidatePath("/", "layout");
    return "common.saved";
  });
}
const DELETABLE = { cargo_companies: "/admin/cargo", cargo_rates: null, platform_fees: null } as const;
export async function deleteConfig(_: ActionState, fd: FormData) {
  return run("deleteConfig", async () => {
    const { db } = await staff("admin");
    const v = parseForm(z.object({ id: uuid, table: z.enum(["cargo_companies", "cargo_rates", "platform_fees"]) }), fd);
    unwrap(await db.from(v.table).delete().eq("id", v.id));
    refresh();
    const to = DELETABLE[v.table];
    if (to) redirect(to);
    return "common.deleted";
  });
}
export async function setExchangeRate(_: ActionState, fd: FormData) {
  return run("setExchangeRate", async () => {
    const { user, db } = await staff("admin");
    const v = parseForm(z.object({ rate: z.coerce.number().positive().max(100_000), source: z.string().trim().max(120) }), fd);
    unwrap(await db.from("exchange_rates").insert({ rate: v.rate, source: v.source || "manual", created_by: user.id }));
    refresh(); revalidatePath("/", "layout");
    return "common.saved";
  });
}
export async function saveFee(_: ActionState, fd: FormData) {
  return run("saveFee", async () => {
    const { db } = await staff("admin");
    const { id, ...row } = parseForm(z.object({ id: z.union([z.literal(""), uuid]).optional(), code: z.string().regex(/^[a-z_]{2,40}$/), name_mn: z.string().trim().min(1).max(80), name_en: z.string().trim().min(1).max(80), name_zh: z.string().trim().min(1).max(80), kind: z.enum(["percent", "fixed"]), value: z.coerce.number().nonnegative(), min_mnt: z.coerce.number().nonnegative(), is_active: on }), fd);
    unwrap(id ? await db.from("platform_fees").update(row).eq("id", id) : await db.from("platform_fees").insert(row));
    refresh(); revalidatePath("/", "layout");
    return "common.saved";
  });
}
export async function saveMarketplace(_: ActionState, fd: FormData) {
  return run("saveMarketplace", async () => {
    const { db } = await staff("admin");
    const { id, ...row } = parseForm(z.object({ id: z.enum(MARKETPLACES), is_enabled: on, trust_provider_price: on }), fd);
    unwrap(await db.from("marketplaces").update(row).eq("id", id));
    refresh(); revalidatePath("/", "layout");
    return "common.saved";
  });
}
export async function saveSettings(_: ActionState, fd: FormData) {
  return run("saveSettings", async () => {
    const { db } = await staff("admin");
    const group = fd.get("group");
    let rows: { key: string; value: Exclude<Json, null> }[];
    if (group === "ai") {
      const v = parseForm(z.object({ enabled: on, model: optText(80), effort: z.enum(["low", "medium", "high"]), max_candidates: z.coerce.number().int().min(2).max(20), daily_limit: z.coerce.number().int().min(1).max(1000) }), fd);
      rows = [{ key: "ai", value: v }];
    } else if (group === "orders") {
      const v = parseForm(z.object({ price_max_age_hours: z.coerce.number().int().min(1).max(8760), cargo_prepaid: on }), fd);
      rows = [{ key: "price_max_age_hours", value: v.price_max_age_hours }, { key: "cargo_prepaid", value: v.cargo_prepaid }];
    } else {
      const v = parseForm(z.object({ enabled: on, bank: z.string().trim().max(120), account_number: z.string().trim().max(60), account_name: z.string().trim().max(120) }), fd);
      if (v.enabled && !(v.bank && v.account_number && v.account_name)) throw new AppError("invalid_input");
      rows = [{ key: "bank_transfer", value: v }];
    }
    for (const r of rows) unwrap(await db.from("admin_settings").update({ value: r.value }).eq("key", r.key));
    refresh();
    return "common.saved";
  });
}
export async function setRole(_: ActionState, fd: FormData) {
  return run("setRole", async () => {
    const { db } = await staff("admin");
    const v = parseForm(z.object({ user_id: uuid, name: z.string().max(200), role: z.enum(["admin", "support", "agent"]), grant: z.enum(["0", "1"]) }), fd);
    if (v.role === "agent") unwrap(await db.from("purchasing_agents").upsert({ user_id: v.user_id, display_name: v.name || "Agent", is_active: v.grant === "1" }));
    else if (v.grant === "1") unwrap(await db.from("user_roles").insert({ user_id: v.user_id, role: v.role }));
    else unwrap(await db.from("user_roles").delete().eq("user_id", v.user_id).eq("role", v.role));
    refresh();
    return "common.saved";
  });
}
