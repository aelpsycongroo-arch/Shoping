import { beforeAll, describe, expect, it, vi } from "vitest";
import { verifyPicks } from "@/lib/ai/assistant";
import { verifyAnalysis } from "@/lib/ai/reviews";
import { errorCode } from "@/lib/errors";
import { shop } from "@/lib/i18n/shop";
import { staff } from "@/lib/i18n/staff";
import { translator } from "@/lib/i18n/messages";
import { parseMarketplaceUrl } from "@/lib/marketplace/url";
import { estimate } from "@/lib/pricing";
import { safeNext } from "@/lib/utils";

describe("marketplace links", () => {
  it.each([
    ["https://item.taobao.com/item.htm?spm=a.b&id=600123456789", "taobao", "600123456789"],
    ["https://detail.tmall.com/item.htm?id=600123456789&skuId=1", "taobao", "600123456789"],
    ["【淘宝】https://e.tb.cn/h.abcDEF?tk=xyz 「好物」点击链接", "taobao", null],
    ["https://mobile.yangkeduo.com/goods.html?goods_id=123456789", "pinduoduo", "123456789"],
    ["https://mobile.yangkeduo.com/goods.html?goods_sign=E9b2_AbCdEf-123", "pinduoduo", "E9b2_AbCdEf-123"],
    ["https://detail.1688.com/offer/712345678901.html?spm=x", "1688", "712345678901"],
    ["detail.1688.com/offer/712345678901.html", "1688", "712345678901"],
    ["https://www.alibaba.com/product-detail/Bag-Waterproof_1600123456789.html", "alibaba", "1600123456789"],
  ])("reads %s", (input, marketplace, externalId) => expect(parseMarketplaceUrl(input)).toMatchObject({ marketplace, externalId }));
  it.each(["https://taobao.com.evil.test/item.htm?id=600123456789", "https://evil.test/?u=taobao.com", "https://user:pw@item.taobao.com/item.htm?id=1234567", "https://faketaobao.com/item.htm?id=1234567", "javascript:alert(1)", "waterproof backpack"])("rejects %s", (x) => expect(parseMarketplaceUrl(x)).toBeNull());
});

it("only redirects within the site", () => {
  for (const bad of ["https://evil.test", "//evil.test", "/\\evil.test", "javascript:alert(1)", "", null, "/a b"]) expect(safeNext(bad)).toBe("/account");
  expect(safeNext("/p/1?x=2")).toBe("/p/1?x=2");
});

describe("price estimates", () => {
  const ctx = { rate: 500.5, fees: [{ code: "service", kind: "percent", value: 5, min_mnt: 2000 }], cargo: { price_per_kg_mnt: 3000, min_weight_kg: 1 } };
  it("adds fees, domestic shipping and minimum cargo weight", () => expect(estimate({ price_cny: 100, domestic_shipping_cny: 10, weight_kg: 0.4 }, ctx)).toEqual({ item_mnt: 50050, delivered_mnt: 50050 + 2503 + 5005 + 3000, cargo_included: true }));
  it("says when cargo is not included", () => expect(estimate({ price_cny: 1, domestic_shipping_cny: null, weight_kg: null }, ctx).cargo_included).toBe(false));
  it("has no price without a rate", () => expect(estimate({ price_cny: 100, domestic_shipping_cny: 0, weight_kg: 1 }, { ...ctx, rate: null }).item_mnt).toBeNull());
});

describe("AI output checks", () => {
  const c = (ref: string, component: string, delivered: number | null) => ({ ref, component, id: `id-${ref}`, price: 1, delivered, min_qty: 1 });
  const pick = (kind: "best_overall" | "best_budget", refs: string[], status: "compatible" | "incompatible" | "not_applicable" = "not_applicable") => ({ kind, product_refs: refs, why: "", facts: [], assumptions: [], problems: [], compatibility: { status, note: null } });
  const all = [c("p1", "cpu", 100), c("p2", "board", 200), c("p3", "cpu", null)];
  it("drops invented products", () => expect(verifyPicks([pick("best_overall", ["p1", "p9"])], all, ["cpu", "board"], null)).toEqual([]));
  it("drops incomplete sets", () => expect(verifyPicks([pick("best_overall", ["p1"])], all, ["cpu", "board"], null)).toEqual([]));
  it("drops two of the same part", () => expect(verifyPicks([pick("best_overall", ["p1", "p3"])], all, ["cpu", "board"], null)).toEqual([]));
  it("drops incompatible sets", () => expect(verifyPicks([pick("best_overall", ["p1", "p2"], "incompatible")], all, ["cpu", "board"], null)).toEqual([]));
  it("keeps one pick per kind and computes the budget itself", () => {
    const r = verifyPicks([pick("best_overall", ["p1", "p2"]), pick("best_overall", ["p3", "p2"])], all, ["cpu", "board"], 299);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ product_ids: ["id-p1", "id-p2"], over_budget: true });
  });
  it("counts complaints from real citations only", () => {
    const text = { mn: "", en: "", zh: "" };
    const r = verifyAnalysis({ summary: text, positives: [{ text, review_numbers: [99] }], complaints: [{ type: "wrong_size", text, review_numbers: [1, 1, 50] }, { type: "poor_material", text, review_numbers: [2, 3] }] }, 5);
    expect(r.positives).toEqual([]);
    expect(r.complaints.map((x) => [x.type, x.mentions, x.recurring])).toEqual([["poor_material", 2, true], ["wrong_size", 1, false]]);
  });
});

describe("messages", () => {
  const all = Object.entries({ ...shop, ...staff });
  const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();
  it("has every text in all languages with the same placeholders", () => { for (const [k, v] of all) { expect(v.every((s) => s.trim()), k).toBe(true); expect(new Set(v.map(vars)).size, k).toBe(1); } });
  it("has no key defined twice", () => expect(Object.keys(shop).filter((k) => k in staff)).toEqual([]));
  it("fills placeholders", () => expect(translator("en")("search.count", { n: 3 })).toBe("3 products"));
  it("keeps staff text out of the customer bundle", () => expect(Object.keys(shop).some((k) => k.startsWith("staff."))).toBe(false));
});

it("explains every error the database can raise", async () => {
  const fs = await import("node:fs");
  const sql = fs.readFileSync("supabase/migrations/20261223000200_functions.sql", "utf8");
  const codes = [...sql.matchAll(/raise exception '([a-z_]+)'/g)].map((m) => m[1]);
  const quote = [...sql.matchAll(/then '([a-z_]+)'\n/g)].map((m) => m[1]);
  const src = (fs.readdirSync("src", { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => fs.readFileSync(`src/${f}`, "utf8")).join("\n");
  const app = [...src.matchAll(/new AppError\("([a-z_]+)"/g)].map((m) => m[1]);
  expect(codes.length + quote.length).toBeGreaterThan(20);
  expect([...new Set([...codes, ...quote, ...app])].filter((c) => !(`error.${c}` in { ...shop, ...staff }))).toEqual([]);
});

it("hides unexpected database errors", () => {
  expect(errorCode({ code: "P0001", message: "quote_changed" })).toBe("quote_changed");
  expect(errorCode({ code: "42P01", message: "relation secret_table does not exist" })).toBe("unexpected");
});

describe("QPay callback", () => {
  beforeAll(() => { for (const [k, v] of Object.entries({ NEXT_PUBLIC_SITE_URL: "http://x.test", NEXT_PUBLIC_SUPABASE_URL: "http://x.test", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "k", SUPABASE_SECRET_KEY: "k", PAYMENT_CALLBACK_SECRET: "s".repeat(40), QPAY_BASE_URL: "http://qpay.test", QPAY_USERNAME: "u", QPAY_PASSWORD: "p", QPAY_INVOICE_CODE: "c" })) vi.stubEnv(k, v); });
  it("accepts only its own signature, per payment", async () => {
    const { signCallback, verifyCallback } = await import("@/lib/payments/qpay");
    expect(verifyCallback("a", signCallback("a"))).toBe(true);
    expect(verifyCallback("b", signCallback("a"))).toBe(false);
    expect(verifyCallback("a", "")).toBe(false);
  });
  it("counts only paid MNT rows", async () => {
    const { checkInvoice } = await import("@/lib/payments/qpay");
    const rows = [{ payment_id: 1, payment_status: "NEW", payment_amount: "900", payment_currency: "MNT" }, { payment_id: 2, payment_status: "PAID", payment_amount: "500.00", payment_currency: "MNT" }, { payment_id: 3, payment_status: "PAID", payment_amount: 500, payment_currency: "USD" }];
    vi.stubGlobal("fetch", async (u: string) => Response.json(u.endsWith("/token") ? { access_token: "t", expires_in: 3600 } : { count: 3, rows }));
    expect(await checkInvoice("i")).toEqual({ paymentId: "2", amount: 500 });
    vi.unstubAllGlobals();
  });
});
