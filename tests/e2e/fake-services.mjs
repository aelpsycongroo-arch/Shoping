// Stand-ins for the outside services, used only by the browser tests. Nothing here is reachable from the app's own code.
import { createServer } from "node:http";

const L = (mn, en = mn, zh = mn) => ({ mn, en, zh });
const T = (id, title, title_en, price_cny, over = {}) => ({ id, url: `https://item.taobao.com/item.htm?id=${id}`, title, title_en, images: [`https://img.example.com/${id}.png`], price_cny, price_is_live: true, seller: { id: "s1", name: "测试店铺", rating: 4.8, rating_scale: 5 }, rating: 4.6, purchase_count: 1200, domestic_shipping_cny: 0, weight_kg: 0.9, ...over });
const products = [
  T("900000000001", "防水双肩包 15.6寸电脑", "Waterproof backpack for 15.6 inch laptop", 129, { specs: [{ name: "材质", value: "900D 牛津布" }, { name: "容量", value: "28L" }], variants: [{ id: "v1", name: "黑色", price_cny: 129, stock: 50 }, { id: "v2", name: "灰色", price_cny: 135, stock: 0 }] }),
  T("900000000002", "轻便防水书包", "Light waterproof school bag", 59, { seller: null, purchase_count: null, purchase_count_label: "300+", rating: null }),
  T("900000000003", "户外登山包 40L", "Outdoor hiking backpack 40L", 219),
];
const reviews = { "900000000001": [["r1", 2, "拉链用了两周就坏了"], ["r2", 5, "很防水，下雨没事"], ["r3", 3, "拉链不顺"], ["r4", 5, "质量不错，能放电脑"]], "900000000002": [], "900000000003": [["r5", 4, "背着舒服"]] };
const invoices = new Map(), purchases = new Map(), log = [];
let buyMode = "confirmed", n = 0;

function ai(body) {
  const props = Object.keys(body.output_config.format.schema.properties ?? {});
  const text = body.messages[0].content.at(-1).text;
  if (props.includes("components")) return { kind: "shopping", clarification: null, summary: "Зөөврийн компьютер багтах, ус нэвтэрдэггүй үүргэвч", budget_mnt: 100000, requirements: ["Ус нэвтэрдэггүй", "15.6 инчийн компьютер багтах"], components: [{ key: "backpack", label: "Үүргэвч", query_zh: "防水双肩包", query_en: "waterproof backpack", category_id: "shoes_bags" }] };
  if (props.includes("complaints")) {
    const list = JSON.parse(text.slice(text.indexOf("\n") + 1));
    const zip = list.filter((r) => r.text.includes("拉链")).map((r) => r.number), good = list.filter((r) => !r.text.includes("拉链")).map((r) => r.number);
    return { summary: L("Худалдан авагчид ус нэвтрүүлдэггүйг нь магтдаг ч цахилгааных нь чанарт гомдолтой.", "Buyers like the waterproofing but complain about the zip.", "买家认可防水，但抱怨拉链。"), positives: [{ text: L("Борооны ус нэвтрүүлээгүй", "Stays dry in rain", "下雨不进水"), review_numbers: good }], complaints: zip.length ? [{ type: "short_lifespan", text: L("Цахилгаан нь хурдан эвдэрдэг", "The zip breaks quickly", "拉链易坏"), review_numbers: [...zip, 99] }] : [] };
  }
  if (props.includes("picks")) {
    const c = JSON.parse(text).components[0].candidates, by = (id) => c.find((x) => x.title_en?.includes(id))?.ref;
    const p = (kind, ref, why) => ({ kind, product_refs: [ref], why, facts: ["15.6 инчийн компьютерт зориулсан"], assumptions: ["Ус үл нэвтрэх зэрэг (IPX) заагаагүй"], problems: ["Цахилгаан эвдрэх гомдол давтагдсан"], compatibility: { status: "not_applicable", note: null } });
    return { picks: [p("best_overall", by("15.6"), "Шаардлагыг хамгийн бүрэн хангаж байгаа бөгөөд сэтгэгдэл сайтай."), p("best_budget", by("school"), "Хамгийн хямд сонголт, гэхдээ сэтгэгдэл байхгүй."), p("best_quality", "p99", "invented product: the app must drop this")], note: null };
  }
  if (props.includes("items")) return { items: [...text.matchAll(/"ref":\s*"([^"]+)"/g)].map((m) => ({ ref: m[1], text: `Монгол орчуулга ${m[1]}` })) };
  return { zh: "双肩包", en: "backpack" };
}

const routes = {
  "/gw/v1/search": () => ({ items: products }), "/gw/v1/image-search": () => ({ items: products.slice(0, 1) }),
  "/gw/v1/product": (b) => ({ item: products.find((p) => p.id === b.id) ?? null }),
  "/gw/v1/reviews": (b) => ({ items: (reviews[b.id] ?? []).map(([id, rating, body]) => ({ id, rating, body, photos: [] })) }),
  "/gw/v1/purchases": (b) => { purchases.set(b.client_reference, b); return buyMode === "garbled" ? { oops: true } : { status: "confirmed", marketplace_order_number: `TB${1e9 + ++n}`, unit_price_cny: b.max_unit_price_cny, shipping_cny: 0 }; },
  "/gw/v1/purchases/status": (b) => (purchases.has(b.client_reference) ? { status: "confirmed", marketplace_order_number: `TB${2e9 + ++n}`, unit_price_cny: 129, shipping_cny: 0 } : { status: "failed" }),
  "/qpay/v2/auth/token": () => ({ access_token: "t", expires_in: 3600 }),
  "/qpay/v2/invoice": (b) => { const id = `inv-${++n}`; invoices.set(id, { ...b, paid: 0 }); return { invoice_id: id, qr_text: "x", qr_image: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", qPay_shortUrl: "https://qpay.test/x", urls: [{ name: "Khan bank", description: "Хаан банк", link: "khanbank://q?qPay_QRcode=x" }, { name: "bad", description: "bad", link: "javascript:alert(1)" }] }; },
  "/qpay/v2/payment/check": (b) => { const i = invoices.get(b.object_id); return { count: 1, rows: i?.paid ? [{ payment_id: `pay-${b.object_id}`, payment_status: "PAID", payment_amount: String(i.paid), payment_currency: "MNT" }] : [] }; },
  "/control/pay": (b) => { const [, i] = [...invoices].findLast(([, x]) => x.sender_invoice_no.startsWith(b.order)); i.paid = b.amount ?? i.amount; return { callback: i.callback_url }; },
  "/control/buy": (b) => { buyMode = b.mode; return {}; }, "/control/log": () => log,
};
createServer((req, res) => {
  let raw = "";
  req.on("data", (d) => (raw += d)).on("end", () => {
    const path = req.url.split("?")[0], body = raw ? JSON.parse(raw) : {};
    log.push({ path, idem: req.headers["idempotency-key"] });
    let out;
    try {
      out = path === "/anthropic/v1/messages" ? { id: "msg_1", type: "message", role: "assistant", model: body.model, stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 10, output_tokens: 10 }, content: [{ type: "text", text: JSON.stringify(ai(body)) }] } : routes[path]?.(body);
    } catch (e) { console.error(path, e); }
    res.writeHead(out ? 200 : 500, { "Content-Type": "application/json" }).end(JSON.stringify(out ?? { error: path }));
  });
}).listen(4010, "127.0.0.1");
