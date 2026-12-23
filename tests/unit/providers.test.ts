import { afterEach, describe, expect, it, vi } from "vitest";
import { Ali1688Adapter, oceanSign } from "@/lib/marketplace/providers/ali1688";
import { GatewayAdapter } from "@/lib/marketplace/providers/gateway";
import { PinduoduoAdapter, pddSign } from "@/lib/marketplace/providers/pinduoduo";

const calls: { url: string; init: RequestInit }[] = [];
const reply = (...bodies: unknown[]) => { let i = 0; vi.stubGlobal("fetch", async (url: string, init: RequestInit) => { calls.push({ url, init }); const b = bodies[Math.min(i++, bodies.length - 1)]; return b instanceof Response ? b.clone() : Response.json(b); }); };
afterEach(() => { vi.unstubAllGlobals(); calls.length = 0; });

describe("gateway", () => {
  const g = new GatewayAdapter("taobao", "https://gw.test/", "key");
  it("maps a product and leaves unknown values empty", async () => {
    reply({ items: [{ id: 5, url: "//item.taobao.com/item.htm?id=5", title: "包", images: ["//img.test/a.jpg", "bad"], price_cny: 99.5 }] });
    const [p] = await g.search({ query: "包" });
    expect(p).toMatchObject({ external_id: "5", url: "https://item.taobao.com/item.htm?id=5", images: ["https://img.test/a.jpg"], price_cny: 99.5, price_is_live: false });
    for (const k of ["rating", "purchase_count", "weight_kg", "seller"] as const) expect(p[k] ?? null).toBeNull();
    expect((calls[0].init.headers as Record<string, string>).Authorization).toBe("Bearer key");
  });
  it("skips one malformed product, not the page", async () => { vi.spyOn(console, "error").mockImplementation(() => {}); reply({ items: [{ id: 1 }, { id: 2, url: "https://x.test/2", title: "ok" }] }); expect(await g.search({ query: "x" })).toHaveLength(1); });
  it("fails clearly on an unexpected shape", async () => { reply({ data: [] }); await expect(g.search({ query: "x" })).rejects.toThrow("unexpected response shape"); });
  it("retries reads once, never purchases", async () => {
    reply(new Response("", { status: 503 }), { items: [] });
    expect(await g.search({ query: "x" })).toEqual([]);
    expect(calls).toHaveLength(2);
    reply(new Response("", { status: 503 }));
    calls.length = 0;
    await expect(g.post("/v1/purchases", {}, { retry: false })).rejects.toThrow("HTTP 503");
    expect(calls).toHaveLength(1);
  });
});

describe("1688", () => {
  const a = new Ali1688Adapter({ appKey: "k", appSecret: "s", accessToken: "t" });
  it("signs with sorted parameters", () => { expect(oceanSign("p", { b: "2", a: "1" }, "s")).toBe(oceanSign("p", { a: "1", b: "2" }, "s")); expect(oceanSign("p", { a: "1" }, "s")).toMatch(/^[0-9A-F]{40}$/); });
  it("uses the smallest-quantity price and never claims reviews", async () => {
    reply({ result: { success: true, result: { offerId: 7, subject: "螺丝刀", status: "published", productImage: { images: ["https://img.test/1.jpg"] }, productSaleInfo: { priceRangeList: [{ startQuantity: 1, price: "12.5" }, { startQuantity: 100, price: "9" }] }, minOrderQuantity: 2 } } });
    expect(await a.getProduct("7")).toMatchObject({ external_id: "7", price_cny: 12.5, min_order_quantity: 2, available: true });
    expect(a.capabilities.reviews).toBe(false);
  });
  it("surfaces API errors", async () => { reply({ result: { success: "false", message: "no permission" } }); await expect(a.search({ query: "x" })).rejects.toThrow("no permission"); });
});

describe("Pinduoduo", () => {
  const p = new PinduoduoAdapter({ clientId: "c", clientSecret: "s", pid: "1_2" });
  it("signs as secret + sorted pairs + secret", () => expect(pddSign({ b: "2", a: "1" }, "s")).toBe(pddSign({ a: "1", b: "2" }, "s")));
  it("converts fen to yuan and keeps the sales label verbatim", async () => { reply({ goods_search_response: { goods_list: [{ goods_sign: "E9abcdefgh", goods_name: "背包", goods_image_url: "http://img.test/a.jpg", min_group_price: 4590, sales_tip: "10万+" }] } }); expect((await p.search({ query: "包" }))[0]).toMatchObject({ external_id: "E9abcdefgh", price_cny: 45.9, purchase_count_label: "10万+", images: ["https://img.test/a.jpg"] }); });
  it("surfaces API errors", async () => { reply({ error_response: { error_msg: "授权失败" } }); await expect(p.search({ query: "x" })).rejects.toThrow("授权失败"); });
});
