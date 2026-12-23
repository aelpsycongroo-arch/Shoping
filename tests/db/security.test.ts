import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addToCart, anon, db, makeAddress, makeCargo, makeProduct, makeUser, paidOrder, service, setPricing, type User } from "./helpers";

let a: User, b: User, admin: User, agent: User, support: User, order: string;

beforeAll(async () => {
  [a, b, admin, agent, support] = await Promise.all([makeUser(), makeUser(), makeUser("admin"), makeUser("agent"), makeUser("support")]);
  await setPricing();
  order = (await paidOrder(a, admin, (await makeCargo()).rateId)).orderId;
  await addToCart(a, await makeProduct());
});
afterAll(() => db.end());

describe("row level security", () => {
  it("is enabled on every public table", async () => {
    const { rows } = await db.query("select relname from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity");
    expect(rows).toEqual([]);
  });
  it("pins search_path on every security definer function", async () => {
    const { rows } = await db.query("select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','app') and p.prosecdef and not coalesce(p.proconfig::text, '') like '%search_path=%'");
    expect(rows).toEqual([]);
  });
  const privateTables = ["orders", "order_items", "order_status_history", "order_delivery_details", "payments", "refunds", "shipments", "user_addresses",
    "cart_items", "shopping_carts", "profiles", "notifications", "purchase_confirmations", "audit_logs", "user_roles", "ai_recommendations", "support_tickets"];
  it.each(privateTables)("hides %s from strangers and anonymous visitors", async (t) => {
    const { data } = await b.client.from(t).select("*");
    const foreign = (data ?? []).filter((r) => (r.user_id ?? r.id) !== b.id && !(t === "shopping_carts" && r.user_id === b.id));
    expect(foreign).toEqual([]);
    const an = await anon.from(t).select("*");
    expect(an.data ?? []).toEqual([]);
  });
  it("blocks internal tables and functions", async () => {
    for (const t of ["rate_limits", "payment_events"]) expect(((await b.client.from(t).select("*")).data ?? []).length).toBe(0);
    expect((await b.client.rpc("consume_rate_limit", { p_key: "x", p_limit: 1, p_window_seconds: 60 })).error).toBeTruthy();
    expect((await b.client.rpc("ingest_product", { p: {} })).error).toBeTruthy();
    expect((await b.client.rpc("begin_purchase_attempt", { p_order_item_id: order, p_provider: "x", p_actor: b.id })).error).toBeTruthy();
  });
  it("customers cannot escalate or edit configuration", async () => {
    expect((await a.client.from("user_roles").insert({ user_id: a.id, role: "admin" })).error).toBeTruthy();
    expect((await a.client.from("purchasing_agents").insert({ user_id: a.id, display_name: "x" })).error).toBeTruthy();
    expect((await a.client.from("exchange_rates").insert({ rate: 1, created_by: a.id })).error).toBeTruthy();
    await a.client.from("admin_settings").update({ value: true }).eq("key", "cargo_prepaid");
    expect((await db.query("select value from admin_settings where key = 'cargo_prepaid'")).rows[0].value).toBe(false);
    expect((await a.client.rpc("admin_list_users")).error?.message).toBe("forbidden");
    expect((await a.client.rpc("agent_save_product", { p: {} })).error?.message).toBe("forbidden");
    expect(((await a.client.from("admin_settings").select("key")).data ?? []).map((r) => r.key)).not.toContain("ai");
  });
  it("cannot write rows on behalf of someone else", async () => {
    expect((await b.client.from("user_addresses").insert({ user_id: a.id, recipient: "x", phone: "99112233", city: "x", district: "x", detail: "x" })).error).toBeTruthy();
    const { data: cart } = await a.client.from("shopping_carts").select("id").single();
    expect((await b.client.from("cart_items").insert({ cart_id: cart!.id, product_id: await makeProduct(), quantity: 1 })).error).toBeTruthy();
  });
});

describe("staff scope", () => {
  it("agents see unclaimed work but never customer contact details", async () => {
    expect((await agent.client.from("orders").select("id").eq("id", order)).data).toHaveLength(1);
    expect((await agent.client.from("order_delivery_details").select("*").eq("order_id", order)).data).toEqual([]);
    expect((await agent.client.from("user_addresses").select("*")).data).toEqual([]);
    expect((await agent.client.from("payments").select("*")).data).toEqual([]);
    expect((await agent.client.rpc("transition_order", { p_order_id: order, p_to: "purchasing" })).error?.message).toBe("forbidden");
  });
  it("support can read orders but not change money", async () => {
    expect((await support.client.from("orders").select("id").eq("id", order)).data).toHaveLength(1);
    expect((await support.client.rpc("cancel_order", { p_order_id: order })).error?.message).toBe("not_found");
    expect((await support.client.from("cargo_companies").insert({ name: "x" })).error).toBeTruthy();
  });
  it("audits admin changes with the actor", async () => {
    const { data, error } = await admin.client.from("cargo_companies").insert({ name: "Audited" }).select("id").single();
    expect(error).toBeNull();
    const { rows } = await db.query("select actor_id, action from audit_logs where entity = 'cargo_companies' and entity_id = $1", [data!.id]);
    expect(rows).toEqual([{ actor_id: admin.id, action: "insert" }]);
  });
});

describe("sourcing requests", () => {
  it("goes from pasted link to an orderable product through an agent", async () => {
    const { data: req, error } = await a.client.from("sourcing_requests").insert({ user_id: a.id, marketplace_id: "pinduoduo", url: "https://mobile.yangkeduo.com/goods.html?goods_id=1", external_id: "1" }).select("id").single();
    expect(error).toBeNull();
    const { data: pid, error: e2 } = await agent.client.rpc("agent_save_product", { p_request_id: req!.id, p: {
      marketplace_id: "pinduoduo", external_id: "pdd-" + req!.id, url: "https://mobile.yangkeduo.com/goods.html?goods_id=1", title_original: "背包", title_mn: "Үүргэвч", price_cny: 59 } });
    expect(e2).toBeNull();
    const { data: p } = await a.client.from("marketplace_products").select("*, effective_status").eq("id", pid).single();
    expect(p).toMatchObject({ effective_status: "ready", source: "agent", rating: null, purchase_count: null, reviews_status: "unavailable" });
    expect((await a.client.from("notifications").select("kind")).data!.map((n) => n.kind)).toContain("request_quoted");
  });
  it("provider refresh keeps a verified price only while it is unchanged", async () => {
    const id = await makeProduct({ external_id: "keep-" + a.id });
    const base = { marketplace_id: "taobao", external_id: "keep-" + a.id, url: "https://item.taobao.com/item.htm?id=1", source: "gw" };
    const status = async () => (await db.query("select purchase_status s, title_mn t from marketplace_products where id = $1", [id])).rows[0];
    await service.rpc("ingest_product", { p: { ...base, price_cny: 100 } });
    expect(await status()).toEqual({ s: "ready", t: "Туршилтын бараа" });
    await service.rpc("ingest_product", { p: { ...base, price_cny: 101 } });
    expect((await status()).s).toBe("needs_price_verification");
  });
});

it("rate limiter counts atomically", async () => {
  const key = "t:" + a.id;
  const rs = await Promise.all(Array.from({ length: 10 }, () => service.rpc("consume_rate_limit", { p_key: key, p_limit: 4, p_window_seconds: 3600 })));
  expect(rs.filter((r) => r.data === true)).toHaveLength(4);
});

it("address helper stores under the owner", async () => {
  await makeAddress(b);
  expect((await b.client.from("user_addresses").select("id")).data).toHaveLength(1);
});
