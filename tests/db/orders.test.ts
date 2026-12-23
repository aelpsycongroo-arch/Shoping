import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { addToCart, db, makeAddress, makeCargo, makeProduct, makeUser, orderStatus, paidOrder, placeOrder, service, setPricing, type User } from "./helpers";

let user: User, other: User, admin: User, agent: User, agent2: User;
let cargo: { companyId: string; rateId: string };

beforeAll(async () => {
  [user, other, admin, agent, agent2] = await Promise.all([makeUser(), makeUser(), makeUser("admin"), makeUser("agent"), makeUser("agent")]);
  await setPricing({ rate: 500, feePercent: 5 });
  cargo = await makeCargo({ price: 3000, min: 1 });
});
afterAll(() => db.end());

const uploadProof = async (a: User) => {
  const path = `${a.id}/${randomUUID()}.png`;
  const { error } = await a.client.storage.from("purchase-proofs").upload(path, new Blob([new Uint8Array([1])], { type: "image/png" }));
  if (error) throw error;
  return path;
};
const purchase = (a: User, itemId: string, over: Record<string, unknown> = {}) => a.client.rpc("record_purchase", {
  p_order_item_id: itemId, p_marketplace_order_number: "TB123456", p_actual_unit_price_cny: 98, p_actual_shipping_cny: 0, p_proof_path: null, ...over,
});

describe("quote", () => {
  it("adds rate, fee and minimum cargo weight; cargo is settled on arrival by default", async () => {
    const item = await addToCart(user, await makeProduct({ price_cny: 100, weight_kg: 0.25, domestic_shipping_cny: 10 }), 2);
    const { data } = await user.client.rpc("quote_cart", { p_item_ids: [item], p_cargo_rate_id: cargo.rateId });
    expect(data).toMatchObject({
      items_total_mnt: 100_000, domestic_shipping_mnt: 5_000, fees_total_mnt: 5_000,
      cargo_estimate_mnt: 3_000, total_estimate_mnt: 113_000, payable_now_mnt: 110_000, problems: [],
    });
  });
  it("does not invent a cargo cost when the weight is unknown", async () => {
    const item = await addToCart(user, await makeProduct({ weight_kg: null }));
    const { data } = await user.client.rpc("quote_cart", { p_item_ids: [item], p_cargo_rate_id: cargo.rateId });
    expect(data.cargo_estimate_mnt).toBeNull();
    expect(data.estimated_weight_kg).toBeNull();
  });
  it("flags unverified and stale prices, missing variants and unsupported cargo", async () => {
    const stale = await makeProduct();
    await db.query("update marketplace_products set price_verified_at = now() - interval '100 hours' where id = $1", [stale]);
    const withVariants = await makeProduct({ variants: [{ external_id: "a", name: "Улаан", price_cny: 120 }] });
    const limited = await makeCargo({ categories: ["fashion"] });
    const items = await Promise.all([addToCart(user, await makeProduct({}, false)), addToCart(user, stale), addToCart(user, withVariants)]);
    const codes = (d: { problems: { code: string }[] }) => d.problems.map((p) => p.code).sort();
    const q = await user.client.rpc("quote_cart", { p_item_ids: items, p_cargo_rate_id: cargo.rateId });
    expect(codes(q.data)).toEqual(["needs_price_verification", "needs_price_verification", "variant_required"]);
    const ok = await addToCart(user, await makeProduct());
    const q2 = await user.client.rpc("quote_cart", { p_item_ids: [ok], p_cargo_rate_id: limited.rateId });
    expect(codes(q2.data)).toEqual(["cargo_unsupported"]);
  });
  it("cannot quote someone else's cart", async () => {
    const item = await addToCart(other, await makeProduct());
    const { error } = await user.client.rpc("quote_cart", { p_item_ids: [item], p_cargo_rate_id: cargo.rateId });
    expect(error?.message).toBe("cart_changed");
  });
});

describe("placing an order", () => {
  it("creates exactly one order when the same confirmation is sent five times at once", async () => {
    const item = await addToCart(user, await makeProduct());
    const address = await makeAddress(user);
    const key = randomUUID();
    const q = await user.client.rpc("quote_cart", { p_item_ids: [item], p_cargo_rate_id: cargo.rateId });
    const args = { p_item_ids: [item], p_cargo_rate_id: cargo.rateId, p_address_id: address, p_expected_payable: q.data.payable_now_mnt, p_idempotency_key: key };
    const results = await Promise.all(Array.from({ length: 5 }, () => user.client.rpc("place_order", args)));
    expect(new Set(results.map((r) => r.data)).size).toBe(1);
    const { rows } = await db.query("select count(*)::int n from orders where user_id = $1 and idempotency_key = $2", [user.id, key]);
    expect(rows[0].n).toBe(1);
    const h = await db.query("select to_status from order_status_history where order_id = $1 order by created_at", [results[0].data]);
    expect(h.rows.map((r) => r.to_status)).toEqual(["draft", "awaiting_payment"]);
  });
  it("rejects a total that differs from what the customer saw", async () => {
    const product = await makeProduct();
    const item = await addToCart(user, product);
    const { error } = await user.client.rpc("place_order", {
      p_item_ids: [item], p_cargo_rate_id: cargo.rateId, p_address_id: await makeAddress(user), p_expected_payable: 1, p_idempotency_key: randomUUID(),
    });
    expect(error?.message).toBe("quote_changed");
  });
  it("refuses unverified prices and other people's addresses", async () => {
    const bad = await addToCart(user, await makeProduct({}, false));
    expect((await placeOrder(user, [bad], cargo.rateId, await makeAddress(user))).error?.message).toBe("needs_price_verification");
    const good = await addToCart(user, await makeProduct());
    expect((await placeOrder(user, [good], cargo.rateId, await makeAddress(other))).error?.message).toBe("address_required");
  });
});

describe("payments", () => {
  const newOrder = async () => {
    const item = await addToCart(user, await makeProduct());
    const { data } = await placeOrder(user, [item], cargo.rateId, await makeAddress(user));
    return data as string;
  };
  it("customers cannot mark anything paid", async () => {
    const id = await newOrder();
    const { data: pay } = await user.client.rpc("create_payment", { p_order_id: id, p_provider: "qpay" });
    const args = { p_payment_id: pay.id, p_provider_payment_id: "x", p_amount: pay.amount_mnt, p_payload: {} };
    expect((await user.client.rpc("confirm_provider_payment", args)).error).toBeTruthy();
    expect((await user.client.rpc("admin_confirm_bank_transfer", { p_payment_id: pay.id, p_bank_reference: "abc", p_amount: 1 })).error?.message).toBe("forbidden");
    expect((await user.client.from("payments").update({ status: "paid" }).eq("id", pay.id)).error).toBeTruthy();
    expect((await user.client.from("orders").update({ status: "purchased" }).eq("id", id)).error).toBeTruthy();
    expect(await orderStatus(id)).toBe("awaiting_payment");
  });
  it("is idempotent for repeated webhooks and rejects short payments", async () => {
    const id = await newOrder();
    const [a, b] = await Promise.all([1, 2].map(() => user.client.rpc("create_payment", { p_order_id: id, p_provider: "qpay" })));
    expect(a.data.id).toBe(b.data.id);
    const call = (amount: number) => service.rpc("confirm_provider_payment", { p_payment_id: a.data.id, p_provider_payment_id: "QP" + id, p_amount: amount, p_payload: {} });
    expect((await call(a.data.amount_mnt - 1)).data).toBe("amount_mismatch");
    expect(await orderStatus(id)).toBe("awaiting_payment");
    const rs = await Promise.all([1, 2, 3].map(() => call(a.data.amount_mnt)));
    expect(rs.map((r) => r.data).sort()).toEqual(["already_paid", "already_paid", "paid"]);
    expect(await orderStatus(id)).toBe("awaiting_purchasing");
  });
  it("queues a refund when money arrives for a cancelled order", async () => {
    const id = await newOrder();
    const { data: pay } = await user.client.rpc("create_payment", { p_order_id: id, p_provider: "qpay" });
    expect((await user.client.rpc("cancel_order", { p_order_id: id })).error).toBeNull();
    const r = await service.rpc("confirm_provider_payment", { p_payment_id: pay.id, p_provider_payment_id: "L" + id, p_amount: pay.amount_mnt, p_payload: {} });
    expect(r.data).toBe("refund_due");
    expect(await orderStatus(id)).toBe("cancelled");
    const { rows } = await db.query("select amount_mnt::int a, status from refunds where order_id = $1", [id]);
    expect(rows).toEqual([{ a: pay.amount_mnt, status: "pending" }]);
  });
  it("even the service role cannot skip payment or purchase proof", async () => {
    const id = await newOrder();
    expect((await service.from("orders").update({ status: "payment_received" }).eq("id", id)).error?.message).toBe("payment_not_verified");
    expect((await service.from("orders").update({ status: "purchased" }).eq("id", id)).error?.message).toBe("purchase_not_confirmed");
  });
});

describe("purchasing", () => {
  it("runs the full lifecycle with one claim, one purchase and a visible history", async () => {
    const { orderId } = await paidOrder(user, admin, cargo.rateId);
    const claims = await Promise.all([agent, agent2].map((a) => a.client.rpc("claim_order", { p_order_id: orderId })));
    expect(claims.filter((c) => !c.error)).toHaveLength(1);
    const winner = claims[0].error ? agent2 : agent, loser = claims[0].error ? agent : agent2;

    expect((await winner.client.rpc("transition_order", { p_order_id: orderId, p_to: "purchased" })).error?.message).toBe("invalid_transition");
    const { data: items } = await winner.client.from("order_items").select("id").eq("order_id", orderId);
    expect((await purchase(winner, items![0].id)).error?.message).toBe("proof_required");
    expect((await purchase(loser, items![0].id, { p_proof_path: await uploadProof(loser) })).error?.message).toBe("forbidden");

    const proof = await uploadProof(winner);
    const [p1, p2] = await Promise.all([1, 2].map(() => purchase(winner, items![0].id, { p_proof_path: proof })));
    expect(p1.data).toBe(p2.data);
    expect((await purchase(winner, items![0].id, { p_proof_path: proof, p_marketplace_order_number: "OTHER999" })).error?.message).toBe("already_purchased");
    expect(await orderStatus(orderId)).toBe("purchased");

    for (const to of ["shipped_to_china_warehouse", "arrived_china_warehouse", "in_international_transit", "arrived_mongolia", "ready_for_pickup", "delivered"])
      expect((await winner.client.rpc("transition_order", { p_order_id: orderId, p_to: to })).error).toBeNull();
    const { data: h } = await user.client.from("order_status_history").select("to_status").eq("order_id", orderId).order("created_at");
    expect(h!.map((x) => x.to_status)).toEqual(["draft", "awaiting_payment", "payment_received", "awaiting_purchasing", "purchasing", "purchased",
      "shipped_to_china_warehouse", "arrived_china_warehouse", "in_international_transit", "arrived_mongolia", "ready_for_pickup", "delivered"]);
    // Customer sees the purchase happened, not what the platform paid.
    expect((await user.client.from("purchase_confirmations").select("id").eq("order_id", orderId)).data).toEqual([]);
    expect((await user.client.from("order_items").select("purchased_at").eq("order_id", orderId).single()).data!.purchased_at).toBeTruthy();
  });

  it("allows one live automated attempt and blocks retries after an unknown outcome", async () => {
    const { orderId } = await paidOrder(user, admin, cargo.rateId);
    await agent.client.rpc("claim_order", { p_order_id: orderId });
    const { rows } = await db.query("select id from order_items where order_id = $1", [orderId]);
    const begin = () => service.rpc("begin_purchase_attempt", { p_order_item_id: rows[0].id, p_provider: "gw", p_actor: agent.id });
    const tries = await Promise.all([begin(), begin(), begin()]);
    const live = tries.filter((t) => !t.error);
    expect(live).toHaveLength(1);
    const finish = (status: string, ref: string | null, price: number | null) => service.rpc("finish_purchase_attempt", {
      p_attempt_id: live[0].data, p_status: status, p_reference: ref, p_unit_price: price, p_shipping: 0, p_detail: {} });
    await finish("unknown", null, null);
    expect((await begin()).error?.message).toBe("purchase_in_progress");
    expect((await purchase(agent, rows[0].id, { p_proof_path: await uploadProof(agent) })).error?.message).toBe("purchase_in_progress");
    expect((await finish("confirmed", null, null)).error?.message).toBe("purchase_not_confirmed");
    expect(await orderStatus(orderId)).toBe("purchasing");
    expect((await finish("confirmed", "GW-10001", 99)).error).toBeNull();
    expect(await orderStatus(orderId)).toBe("purchased");
  });

  it("cancelling a paid order queues a full refund and completes only with a reference", async () => {
    const { orderId } = await paidOrder(user, admin, cargo.rateId);
    expect((await user.client.rpc("cancel_order", { p_order_id: orderId })).error?.message).toBe("cannot_cancel");
    expect((await admin.client.rpc("cancel_order", { p_order_id: orderId, p_reason: "Дууссан" })).error).toBeNull();
    const { rows } = await db.query("select id from refunds where order_id = $1", [orderId]);
    expect(rows).toHaveLength(1);
    expect((await admin.client.rpc("admin_complete_refund", { p_refund_id: rows[0].id, p_reference: "" })).error?.message).toBe("reference_required");
    expect((await admin.client.rpc("admin_complete_refund", { p_refund_id: rows[0].id, p_reference: "BANK-1" })).error).toBeNull();
    expect(await orderStatus(orderId)).toBe("refunded");
  });
});
