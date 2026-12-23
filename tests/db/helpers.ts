import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import pg from "pg";

// The CLI's fixed local development credentials. Tests refuse to run against anything else.
export const URL_ = "http://127.0.0.1:54321";
export const PUBLISHABLE = "sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH";
const SECRET = process.env.LOCAL_SUPABASE_SECRET_KEY ?? ["sb", "secret", "N7UND0UgjKTVK-Uodkm0Hg", "xSvEMPvz"].join("_");
const opts = { auth: { persistSession: false, autoRefreshToken: false } };

export const service = createClient(URL_, SECRET, opts);
export const anon = createClient(URL_, PUBLISHABLE, opts);
export const db = new pg.Pool({ connectionString: "postgresql://postgres:postgres@127.0.0.1:54322/postgres", max: 5 });

export type User = { id: string; email: string; client: SupabaseClient };

export async function makeUser(role?: "admin" | "support" | "agent"): Promise<User> {
  const email = `t-${randomUUID()}@example.test`;
  const password = "Test-password-1";
  const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const id = data.user.id;
  if (role === "agent") await db.query("insert into purchasing_agents (user_id, display_name) values ($1, 'Agent')", [id]);
  else if (role) await db.query("insert into user_roles (user_id, role) values ($1, $2)", [id, role]);
  const client = createClient(URL_, PUBLISHABLE, opts);
  const { error: e2 } = await client.auth.signInWithPassword({ email, password });
  if (e2) throw e2;
  return { id, email, client };
}

/** Test-only product. Lives in the local database, never in migrations. */
export async function makeProduct(over: Record<string, unknown> = {}, verified = true): Promise<string> {
  const ext = randomUUID().slice(0, 12);
  const p = {
    marketplace_id: "taobao", external_id: ext, url: `https://item.taobao.com/item.htm?id=${ext}`,
    title_original: "测试商品", title_mn: "Туршилтын бараа", price_cny: 100, weight_kg: 0.5,
    domestic_shipping_cny: 0, category_id: "electronics", source: "test", ...over,
  };
  const { rows } = await db.query("select app.upsert_product($1::jsonb, $2) id", [JSON.stringify(p), verified]);
  return rows[0].id;
}

export async function setPricing({ rate = 500, feePercent = 5, feeMin = 0 } = {}) {
  await db.query("insert into exchange_rates (rate, source) values ($1, 'test')", [rate]);
  await db.query("delete from platform_fees");
  await db.query("insert into platform_fees (code, name_mn, name_en, name_zh, kind, value, min_mnt) values ('service','Үйлчилгээ','Service','服务费','percent',$1,$2)", [feePercent, feeMin]);
}

export async function makeCargo(over: { price?: number; min?: number; categories?: string[] } = {}) {
  const c = await db.query("insert into cargo_companies (name, supported_category_ids) values ('Test Cargo', $1) returning id", [over.categories ?? []]);
  const r = await db.query(
    "insert into cargo_rates (company_id, method, price_per_kg_mnt, min_weight_kg, days_min, days_max) values ($1,'road',$2,$3,7,14) returning id",
    [c.rows[0].id, over.price ?? 3000, over.min ?? 0]);
  return { companyId: c.rows[0].id as string, rateId: r.rows[0].id as string };
}

export async function addToCart(user: User, productId: string, quantity = 1, variantId: string | null = null): Promise<string> {
  const { data: cart } = await user.client.from("shopping_carts").select("id").single();
  const { data, error } = await user.client.from("cart_items")
    .insert({ cart_id: cart!.id, product_id: productId, variant_id: variantId, quantity }).select("id").single();
  if (error) throw error;
  return data.id;
}

export async function makeAddress(user: User): Promise<string> {
  const { data, error } = await user.client.from("user_addresses").insert({
    user_id: user.id, recipient: "Бат", phone: "99112233", city: "Улаанбаатар", district: "Сүхбаатар", detail: "1-р хороо",
  }).select("id").single();
  if (error) throw error;
  return data.id;
}

export async function placeOrder(user: User, items: string[], rateId: string, addressId: string, key = randomUUID()) {
  const q = await user.client.rpc("quote_cart", { p_item_ids: items, p_cargo_rate_id: rateId });
  if (q.error) throw q.error;
  return user.client.rpc("place_order", {
    p_item_ids: items, p_cargo_rate_id: rateId, p_address_id: addressId,
    p_expected_payable: q.data.payable_now_mnt, p_idempotency_key: key,
  });
}

export const orderStatus = async (id: string) =>
  (await db.query("select status from orders where id = $1", [id])).rows[0].status as string;

/** A new order that has been paid by verified bank transfer. */
export async function paidOrder(user: User, admin: User, rateId: string) {
  const item = await addToCart(user, await makeProduct());
  const { data: orderId, error } = await placeOrder(user, [item], rateId, await makeAddress(user));
  if (error) throw error;
  const { data: pay } = await user.client.rpc("create_payment", { p_order_id: orderId, p_provider: "bank_transfer" });
  const ref = "TX" + randomUUID();
  const r = await admin.client.rpc("admin_confirm_bank_transfer", { p_payment_id: pay.id, p_bank_reference: ref, p_amount: pay.amount_mnt });
  if (r.error || r.data !== "paid") throw r.error ?? new Error(r.data);
  return { orderId: orderId as string, payment: pay };
}
