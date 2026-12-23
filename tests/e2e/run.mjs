// Full journeys in a real browser against the production build, local Supabase and fake outside services.
// Needs: npm run db:start && npm run build. Clears the LOCAL database first.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { setTimeout as sleep } from "node:timers/promises";
import pg from "pg";
const { chromium } = createRequire(import.meta.url)("playwright");

const SITE = "http://localhost:3000", FAKE = "http://127.0.0.1:4010", MAIL = "http://127.0.0.1:54324", OUT = process.env.SHOTS ?? "tests/e2e/shots";
mkdirSync(OUT, { recursive: true });
const db = new pg.Client("postgresql://postgres:postgres@127.0.0.1:54322/postgres");
const q = async (sql, p) => (await db.query(sql, p)).rows;
const control = async (path, b = {}) => (await fetch(FAKE + path, { method: "POST", body: JSON.stringify(b) })).json();
const env = { ...process.env, ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: `${FAKE}/anthropic`, GATEWAY_TAOBAO_URL: `${FAKE}/gw`, GATEWAY_TAOBAO_KEY: "k", GATEWAY_PURCHASING: "taobao", QPAY_BASE_URL: `${FAKE}/qpay`, QPAY_USERNAME: "u", QPAY_PASSWORD: "p", QPAY_INVOICE_CODE: "c", PAYMENT_CALLBACK_SECRET: "x".repeat(40), CRON_SECRET: "cron-secret-for-tests" };
const kids = [spawn("node", ["tests/e2e/fake-services.mjs"], { stdio: "inherit" }), spawn("node", ["node_modules/next/dist/bin/next", "start", "-p", "3000"], { env, stdio: ["ignore", "ignore", "pipe"] })];
let serverLog = ""; kids[1].stderr.on("data", (d) => (serverLog += d));
const problems = [];
let browser, passed = 0;
const step = async (name, fn) => { const t = Date.now(); await fn(); passed++; console.log(`ok  ${name} (${Date.now() - t} ms)`); };

async function person(viewport = { width: 1280, height: 900 }) {
  const ctx = await browser.newContext({ viewport, locale: "mn-MN" });
  ctx.setDefaultTimeout(12_000);
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mPMqP7/HwAFPQKfIQ1sSwAAAABJRU5ErkJggg==", "base64");
  await ctx.route("https://img.example.com/**", (r) => r.fulfill({ contentType: "image/png", body: png }));
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error" && !/404|401|403/.test(m.text())) problems.push(`${page.url()}: ${m.text().slice(0, 300)}`); });
  page.on("pageerror", (e) => problems.push(`${page.url()}: ${e.message.slice(0, 300)}`));
  page.on("dialog", (d) => d.accept());
  return page;
}
async function signUp(page, email, name) {
  await page.goto(`${SITE}/register`);
  await page.fill("[name=full_name]", name); await page.fill("[name=email]", email); await page.fill("[name=password]", "Long-enough-pass-9");
  await page.click("form:has([name=full_name]) button[type=submit]");
  await page.waitForURL(/sent=confirm/);
  let link;
  for (let i = 0; i < 20 && !link; i++) { const { messages } = await (await fetch(`${MAIL}/api/v1/search?query=to:${email}`)).json(); if (messages?.length) link = (await (await fetch(`${MAIL}/api/v1/message/${messages[0].ID}`)).json()).Text.match(/http\S+verify\S+/)?.[0].replace(/\)$/, ""); else await sleep(200); }
  await page.goto(link);
  await page.waitForURL(/\/account$/);
  return (await q("select id from auth.users where email = $1", [email]))[0].id;
}
const submit = (page, fields) => page.click(`form:has(${fields}) button[type=submit]`);
const status = async (id) => (await q("select status from orders where id = $1", [id]))[0].status;
const eventually = async (fn, what) => { for (let i = 0; i < 60; i++) { if (await fn()) return; await sleep(150); } assert.fail(`timed out: ${what}`); };
const shot = async (page, name, path) => { if (path) await page.goto(SITE + path, { waitUntil: "networkidle" }); const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, `${name} is ${over}px too wide`); await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true }); };

try {
  await db.connect();
  await q(`truncate orders, payments, refunds, purchase_confirmations, purchase_attempts, shipments, support_tickets, sourcing_requests, marketplace_products, product_sellers, cargo_companies, platform_fees, exchange_rates, rate_limits, audit_logs, ai_recommendations, notifications cascade`);
  await q("alter table user_roles disable trigger user"); await q("delete from auth.users"); await q("alter table user_roles enable trigger user");
  await q("update marketplaces set is_enabled = true, trust_provider_price = false");
  for (let i = 0; i < 60; i++) { try { if ((await fetch(`${SITE}/robots.txt`)).ok) break; } catch { await sleep(250); } }
  browser = await chromium.launch();
  const [customer, admin, agent, phone] = await Promise.all([person(), person(), person(), person({ width: 390, height: 844 })]);
  let adminId, agentId, orderA, orderB;
  const url = (p) => p.url().match(/[0-9a-f-]{36}/)[0];

  await step("visitors are sent to sign in, and stay on this site afterwards", async () => {
    await customer.goto(`${SITE}/admin`); assert.match(customer.url(), /\/login\?next=%2Fadmin/);
    await shot(phone, "m-home-empty", "/");
  });
  await step("register, confirm by email, sign in", async () => { [, adminId, agentId] = await Promise.all([signUp(customer, "customer@example.test", "Бат"), signUp(admin, "admin@example.test", "Админ"), signUp(agent, "agent@example.test", "Агент")]); });
  await step("customers cannot open staff pages", async () => { for (const p of ["/admin", "/admin/orders", "/admin/users", "/agent", "/agent/quote"]) { const r = await customer.goto(SITE + p); assert.equal(await customer.locator("text=Энэ хуудас олдсонгүй").count(), 1, `${p} ${r.status()}`); } });
  await step("admin sets rate, fee, cargo, bank account and an agent", async () => {
    await q("insert into user_roles (user_id, role) values ($1, 'admin')", [adminId]); // the documented first-admin step
    await admin.goto(`${SITE}/admin/pricing`); await admin.fill("[name=rate]", "500"); await submit(admin, "[name=rate]"); await admin.waitForSelector("text=500₮");
    await admin.fill("[name=name_mn]", "Үйлчилгээний хөлс"); await admin.fill("[name=name_en]", "Service fee"); await admin.fill("[name=name_zh]", "服务费"); await admin.fill("[name=value]", "5"); await admin.fill("[name=min_mnt]", "2000"); await admin.fill("[name=code]", "service"); await submit(admin, "[name=code]");
    await eventually(async () => (await q("select 1 from platform_fees")).length === 1, "fee saved");
    await admin.goto(`${SITE}/admin/cargo`); await admin.fill("[name=name]", "Тест Карго"); await admin.fill("[name=china_warehouse_address]", "二连浩特 1号仓"); await submit(admin, "[name=china_warehouse_address]"); await admin.waitForURL(/cargo\/[0-9a-f-]{36}/);
    await admin.fill("[name=price_per_kg_mnt]", "3000"); await admin.fill("[name=min_weight_kg]", "1"); await admin.fill("[name=days_min]", "7"); await admin.fill("[name=days_max]", "14"); await submit(admin, "[name=price_per_kg_mnt]"); await eventually(async () => (await q("select 1 from cargo_rates")).length === 1, "rate saved");
    await admin.goto(`${SITE}/admin/settings`); await admin.check("form:has([name=bank]) [name=enabled]"); await admin.fill("[name=bank]", "Хаан банк"); await admin.fill("[name=account_number]", "5000000000"); await admin.fill("[name=account_name]", "Shoping LLC"); await submit(admin, "[name=bank]"); await eventually(async () => (await q("select value->>'enabled' e from admin_settings where key='bank_transfer'"))[0].e === "true", "bank saved");
    await admin.goto(`${SITE}/admin/users`); await admin.click(`form:has(input[value="${agentId}"]):has(input[name=role][value=agent]) button`); await eventually(async () => (await q("select 1 from purchasing_agents")).length === 1, "agent saved");
  });
  await step("the last admin cannot remove themselves", async () => { await admin.goto(`${SITE}/admin/users`); await admin.click(`form:has(input[value="${adminId}"]):has(input[name=role][value=admin]) button`); await admin.waitForSelector("text=Сүүлчийн админыг хасах боломжгүй"); });

  await step("a link we cannot read becomes a request, and an agent prices it", async () => {
    await customer.goto(SITE); await customer.fill("textarea", "https://detail.1688.com/offer/712345678901.html"); await customer.click("form button[type=submit]:has-text('Сонголт')"); await customer.waitForURL(/\/search/);
    await customer.fill("[name=note]", "Хар өнгө"); await submit(customer, "[name=note]"); await customer.waitForURL(/requests/);
    await agent.goto(`${SITE}/agent/requests`); await agent.click("a:has-text('Үнэ оруулах')"); await agent.waitForURL(/quote/);
    await agent.fill("[name=title_original]", "电动螺丝刀"); await agent.fill("[name=title_mn]", "Цахилгаан халив"); await agent.fill("[name=price_cny]", "80"); await agent.fill("[name=weight_kg]", "0.5"); await agent.fill("[name=domestic_shipping_cny]", "6"); await agent.fill("[name=images]", "https://img.example.com/driver.png"); await agent.fill("[name=specs]", "Хүчдэл: 12V"); await agent.selectOption("[name=category_id]", "tools"); await agent.check("[name=checked]"); await submit(agent, "[name=price_cny]"); await agent.waitForURL(/saved=1/);
    await customer.goto(`${SITE}/account/notifications`); await customer.click("text=үнэ бэлэн боллоо"); await customer.waitForURL(/\/p\//); await customer.waitForSelector("text=40,000₮");
    assert.equal(await customer.locator("text=дүгнэлт гаргахгүй").count(), 1, "says reviews were not readable");
  });
  await step("cart and checkout show every cost; the order needs explicit agreement", async () => {
    await submit(customer, "[name=quantity]"); await customer.waitForSelector("text=Сагсанд нэмлээ");
    await customer.goto(`${SITE}/cart`); await customer.click("a:has-text('Захиалах')"); await customer.waitForURL(/checkout/);
    await customer.click("a:has-text('Тест Карго')"); await customer.waitForURL(/rate=/);
    await customer.fill("[name=recipient]", "Бат"); await customer.fill("[name=phone]", "+976 9911 2233"); await customer.fill("[name=district]", "Сүхбаатар"); await customer.fill("[name=detail]", "1-р хороо, 5-1"); await submit(customer, "[name=recipient]");
    await customer.waitForSelector("[name=confirm]");
    // 80 ¥ * 500 = 40,000 + 6 ¥ = 3,000 + fee max(5%, 2,000) = 2,000; cargo 1 kg minimum = 3,000 paid on arrival
    const text = (await customer.locator("dl").last().innerText()).replace(/\s+/g, " "); for (const x of ["40,000₮", "3,000₮", "2,000₮", "48,000₮", "45,000₮"]) assert.ok(text.includes(x), `${x} in ${text}`);
    await customer.click("button:has-text('Захиалга өгөх')"); await sleep(300); assert.equal((await q("select 1 from orders")).length, 0, "no order without the checkbox");
    await shot(customer, "d-checkout");
    await customer.check("[name=confirm]"); await customer.dblclick("button:has-text('Захиалга өгөх')"); await customer.waitForURL(/orders\//); orderA = url(customer);
    assert.equal((await q("select 1 from orders")).length, 1, "double click makes one order"); assert.equal(await status(orderA), "awaiting_payment");
  });
  await step("a price change between viewing and ordering is refused", async () => {
    const pid = (await q("select product_id from order_items"))[0].product_id;
    await customer.goto(`${SITE}/p/${pid}`); await submit(customer, "[name=quantity]"); await customer.waitForSelector("text=Сагсанд нэмлээ"); await customer.goto(`${SITE}/checkout`); await customer.check("[name=confirm]"); await q("update marketplace_products set price_cny = 90 where id = $1", [pid]);
    await customer.click("button:has-text('Захиалга өгөх')"); await customer.waitForSelector("text=Үнэ эсвэл ханш өөрчлөгдсөн"); assert.equal((await q("select 1 from orders")).length, 1); await q("delete from cart_items");
  });
  await step("bank transfer counts only after staff confirm it", async () => {
    await customer.goto(`${SITE}/account/orders/${orderA}`); await customer.click("button:has-text('Дансаар')"); await customer.waitForSelector("text=5000000000"); assert.equal(await status(orderA), "awaiting_payment");
    await admin.goto(`${SITE}/admin/payments`); await admin.fill("[name=reference]", "KB-123456"); await admin.fill("[name=amount]", "1000"); await submit(admin, "[name=reference]"); await admin.waitForSelector("text=захиалгын дүнгээс бага"); assert.equal(await status(orderA), "awaiting_payment");
    await admin.fill("[name=amount]", "45000"); await submit(admin, "[name=reference]"); await eventually(async () => (await status(orderA)) === "awaiting_purchasing", "paid");
  });
  await step("an agent claims, buys with proof, and ships", async () => {
    await agent.goto(`${SITE}/agent`); await agent.click("button:has-text('Хариуцах')"); await agent.waitForURL(/orders\//);
    assert.equal(await agent.locator("text=99112233").count(), 0, "agents do not see the phone number");
    await agent.fill("[name=number]", "1688-998877"); await agent.fill("[name=price]", "78.5"); await agent.check("[name=checked]");
    await agent.setInputFiles("input[type=file]", { name: "proof.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mPMqP7/HwAFPQKfIQ1sSwAAAABJRU5ErkJggg==", "base64") }); await agent.waitForSelector("text=Хуулагдлаа");
    assert.equal(await status(orderA), "purchasing"); await submit(agent, "[name=number]"); await eventually(async () => (await status(orderA)) === "purchased", "purchased"); await agent.waitForSelector("text=1688-998877");
    await agent.fill("[name=china]", "SF1234567890"); await submit(agent, "[name=china]"); await eventually(async () => (await q("select china_tracking_number c from shipments where order_id=$1", [orderA]))[0].c === "SF1234567890", "tracking");
    for (const to of ["shipped_to_china_warehouse", "arrived_china_warehouse", "in_international_transit"]) { await agent.click(`form:has(input[value=${to}]) button`); await eventually(async () => (await status(orderA)) === to, to); await agent.waitForSelector(`form:has(input[value=${to}])`, { state: "detached" }); }
    await shot(agent, "d-agent-order");
  });
  await step("bulk status change from the admin list", async () => {
    for (const to of ["arrived_mongolia", "ready_for_pickup"]) { await admin.goto(`${SITE}/admin/orders?q=99112233&market=1688`); await admin.check("[name='id[]']"); await admin.selectOption("[name=op]", `status:${to}`); await submit(admin, "[name=op]"); await eventually(async () => (await status(orderA)) === to, to); }
    await admin.goto(`${SITE}/admin/orders?market=taobao`); assert.equal(await admin.locator("[name='id[]']").count(), 0, "marketplace filter");
    await admin.goto(`${SITE}/admin/orders?pay=paid`); assert.equal(await admin.locator("[name='id[]']").count(), 1, "payment filter"); await admin.goto(`${SITE}/admin/orders?pay=cancelled`); assert.equal(await admin.locator("[name='id[]']").count(), 0, "payment filter excludes");
  });

  await step("the assistant answers with real products and drops invented ones", async () => {
    await admin.goto(`${SITE}/admin/marketplaces`); await admin.check("form:has(input[value=taobao]) [name=trust_provider_price]"); await submit(admin, "input[value=taobao]"); await eventually(async () => (await q("select trust_provider_price t from marketplaces where id='taobao'"))[0].t, "trust");
    await customer.goto(SITE); await customer.fill("textarea", "100,000₮-өөс доош ус нэвтэрдэггүй үүргэвч"); await customer.click("form button[type=submit]:has-text('Сонголт')"); await customer.waitForURL(/assistant\/[0-9a-f-]{36}/, { timeout: 30_000 });
    const text = await customer.locator("main").innerText(); assert.ok(text.includes("Хамгийн тохиромжтой") && text.includes("Хамгийн хэмнэлттэй")); assert.ok(!text.includes("invented product")); assert.ok(text.includes("4-с 2"), "complaint count comes from real reviews");
    assert.ok(text.includes("Сэтгэгдэл хараахан алга"), "says when there are no reviews"); assert.ok(text.includes("Шууд хайлт хараахан холбогдоогүй"), "names unsearched marketplaces");
    await shot(customer, "d-assistant");
  });
  await step("keyword and photo search", async () => {
    await customer.goto(`${SITE}/search?q=${encodeURIComponent("үүргэвч")}`); await eventually(async () => (await customer.locator("a[href^='/p/']").count()) >= 3, "results"); await shot(customer, "d-search");
    await customer.goto(SITE); const jpg = await customer.evaluate(() => { const c = document.createElement("canvas"); c.width = c.height = 1500; c.getContext("2d").fillRect(0, 0, 700, 700); return c.toDataURL("image/jpeg").split(",")[1]; });
    await customer.setInputFiles("input[type=file]", { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from(jpg, "base64") }); await customer.waitForURL(/ids=/);
  });
  const buy = async () => { const [{ id }] = await q("select id from marketplace_products where external_id='900000000001'"); await customer.goto(`${SITE}/p/${id}`); await customer.click("label:has-text('黑色')"); await submit(customer, "[name=quantity]"); await customer.waitForSelector("text=Сагсанд нэмлээ"); await customer.goto(`${SITE}/checkout`); await customer.check("[name=confirm]"); await customer.click("button:has-text('Захиалга өгөх')"); await customer.waitForURL(/orders\//); return url(customer); };
  const number = async (id) => (await q("select order_number n from orders where id=$1", [id]))[0].n;
  await step("QPay: only QPay's own answer marks an order paid", async () => {
    orderB = await buy(); await customer.click("button:has-text('QPay')"); await customer.waitForSelector("text=Хаан банк"); assert.equal(await customer.locator("a[href^='javascript']").count(), 0);
    await customer.click("button:has-text('Төлбөр шалгах')"); await customer.waitForSelector("text=хараахан ороогүй"); assert.equal(await status(orderB), "awaiting_payment");
    const [p] = await q("select id from payments where order_id=$1", [orderB]); assert.equal((await fetch(`${SITE}/api/webhooks/qpay?payment=${p.id}&sig=${"0".repeat(64)}`)).status, 403);
    await shot(phone, "m-login", "/login");
    const { callback } = await control("/control/pay", { order: await number(orderB) }); const r = await Promise.all([fetch(callback), fetch(callback), fetch(callback)]); assert.deepEqual(r.map((x) => x.status), [200, 200, 200]);
    assert.equal(await status(orderB), "awaiting_purchasing"); assert.equal((await q("select 1 from payments where order_id=$1 and status='paid'", [orderB])).length, 1);
  });
  await step("a signed callback without real payment changes nothing; the hourly job finds missed ones", async () => {
    const id = await buy(); await customer.click("button:has-text('QPay')"); await customer.waitForSelector("text=Хаан банк");
    assert.equal((await fetch(`${SITE}/api/cron/payments`)).status, 401); const run = () => fetch(`${SITE}/api/cron/payments`, { headers: { Authorization: "Bearer cron-secret-for-tests" } }).then((r) => r.json());
    assert.equal((await run()).tally.not_paid, 1); assert.equal(await status(id), "awaiting_payment"); await control("/control/pay", { order: await number(id) }); assert.equal((await run()).tally.paid, 1); assert.equal(await status(id), "awaiting_purchasing");
    await admin.goto(`${SITE}/admin/orders/${id}`); await admin.fill("form:has(button:has-text('цуцлах')) [name=reason]", "Туршилт"); await admin.click("button:has-text('Захиалга цуцлах')"); await eventually(async () => (await status(id)) === "cancelled", "cancelled");
    await admin.goto(`${SITE}/admin/refunds`); await admin.fill("[name=reference]", "REF-777"); await submit(admin, "[name=reference]"); await eventually(async () => (await status(id)) === "refunded", "refunded");
  });
  await step("API purchase: an unclear answer blocks a second purchase until resolved", async () => {
    await agent.goto(`${SITE}/agent`); await agent.click("button:has-text('Хариуцах')"); await agent.waitForURL(/orders\//); await control("/control/buy", { mode: "garbled" });
    await agent.click("button:has-text('API-аар худалдан авах')"); await agent.waitForSelector("text=API-ийн хариу тодорхойгүй"); assert.equal(await status(orderB), "purchasing"); assert.equal(await agent.locator("[name=number]").count(), 0, "manual form is hidden");
    await agent.click("button:has-text('Төлөв шалгах')"); await eventually(async () => (await status(orderB)) === "purchased", "confirmed");
    const log = await control("/control/log"); const buys = log.filter((x) => x.path === "/gw/v1/purchases"); assert.equal(buys.length, 1); assert.ok(buys[0].idem);
  });
  await step("support conversation", async () => {
    await customer.goto(`${SITE}/account/support?order=${orderA}`); await customer.fill("[name=subject]", "Хэзээ ирэх вэ?"); await customer.fill("[name=body]", "<b>Сайн уу</b>"); await submit(customer, "[name=subject]"); await customer.waitForURL(/support\/[0-9a-f-]{36}/); const id = url(customer); assert.equal(await customer.locator("main li b").count(), 0, "messages are plain text");
    await admin.goto(`${SITE}/admin/support/${id}`); await admin.fill("[name=body]", "Маргааш ирнэ"); await submit(admin, "[name=body]"); await customer.waitForTimeout(300); await customer.reload(); await customer.waitForSelector("text=Маргааш ирнэ");
  });
  await step("another customer cannot see someone else's order", async () => { const other = await person(); await signUp(other, "other@example.test", "Дорж"); await other.goto(`${SITE}/account/orders/${orderA}`); assert.equal(await other.locator("text=Энэ хуудас олдсонгүй").count(), 1); await other.context().close(); });
  await step("password reset", async () => {
    const p = await person(); await p.goto(`${SITE}/forgot`); await p.fill("[name=email]", "customer@example.test"); await submit(p, "[name=email]"); await p.waitForURL(/sent=reset/); let link;
    for (let i = 0; i < 20 && !link; i++) { await sleep(200); const { messages } = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent('to:customer@example.test subject:"reset"')}`)).json(); if (messages?.length) link = (await (await fetch(`${MAIL}/api/v1/message/${messages[0].ID}`)).json()).Text.match(/http\S+verify\S+/)?.[0].replace(/\)$/, ""); }
    await p.goto(link); await p.waitForURL(/\/reset/); await p.fill("[name=password]", "short"); await p.evaluate(() => document.querySelector("[name=password]").removeAttribute("minlength")); await submit(p, "[name=password]"); await p.waitForSelector("text=дор хаяж 8"); await p.fill("[name=password]", "Another-good-pass-7"); await submit(p, "[name=password]"); await p.waitForURL(/saved=password/); await p.context().close();
  });
  await step("every page fits phone and desktop, in all languages", async () => {
    await phone.context().addCookies(await customer.context().cookies()); const [{ id: pid }] = await q("select id from marketplace_products where external_id='900000000001'"); const [{ id: rid }] = await q("select id from ai_recommendations where status='completed' limit 1"); const both = (await q("select id from marketplace_products limit 3")).map((x) => `id=${x.id}`).join("&");
    await customer.goto(`${SITE}/p/${pid}`); await customer.click("button:has-text('Хадгалах')"); await customer.waitForSelector("text=Хадгалснаас хасах"); await submit(customer, "[name=quantity]").catch(() => {}); 
    const pages = { home: "/", product: `/p/${pid}`, search: "/search?q=backpack", result: `/assistant/${rid}`, assistant: "/assistant", compare: `/compare?${both}`, cargo: "/cargo", guide: "/guide", cart: "/cart", account: "/account", orders: "/account/orders", order: `/account/orders/${orderA}`, tracking: "/account/tracking", saved: "/account/saved", history: "/account/history", addresses: "/account/addresses", settings: "/account/settings", requests: "/account/requests", support: "/account/support", notifications: "/account/notifications" };
    const staff = { admin: "/admin", "admin-orders": "/admin/orders", "admin-order": `/admin/orders/${orderA}`, "admin-users": "/admin/users", "admin-products": "/admin/products", "admin-markets": "/admin/marketplaces", "admin-cargo": "/admin/cargo", "admin-pricing": "/admin/pricing", "admin-payments": "/admin/payments?status=paid", "admin-refunds": "/admin/refunds", "admin-support": "/admin/support?status=answered", "admin-settings": "/admin/settings", "admin-audit": "/admin/audit", agent: "/agent", "agent-quote": `/agent/quote?product=${pid}` };
    const adminPhone = await person({ width: 390, height: 844 }); await adminPhone.context().addCookies(await admin.context().cookies());
    // Two tabs per person; every page is still opened and measured.
    const visit = async (page, prefix, list) => {
      const queue = Object.entries(list), extra = await page.context().newPage();
      await extra.setViewportSize(page.viewportSize());
      extra.on("console", (m) => { if (m.type() === "error") problems.push(`${extra.url()}: ${m.text().slice(0, 300)}`); });
      extra.on("pageerror", (e) => problems.push(`${extra.url()}: ${e.message.slice(0, 300)}`));
      await Promise.all([page, extra].map(async (tab) => { for (let x; (x = queue.shift());) await shot(tab, `${prefix}-${x[0]}`, x[1]); }));
      await extra.close();
    };
    await Promise.all([visit(phone, "m", pages), visit(customer, "d", pages), visit(admin, "d", staff), visit(adminPhone, "m", staff)]);
    for (const l of ["en", "zh"]) { await phone.context().addCookies([{ name: "locale", value: l, url: SITE }]); for (const n of ["home", "product", "order", "result"]) { await shot(phone, `m-${n}-${l}`, pages[n]); const raw = (await phone.locator("body").innerText()).match(/\b(nav|error|status|product|staff|common)\.[a-z_]+\b/); assert.equal(raw, null, `untranslated ${raw}`); } }
  });
  await step("no browser errors or blocked scripts", async () => assert.deepEqual([...new Set(problems)], []));
  console.log(`\n${passed} journeys passed`);
} catch (e) { console.error("\nFAILED after", passed, "steps\n", e); console.error([...new Set(problems)].slice(0, 10).join("\n")); for (const c of browser?.contexts() ?? []) for (const p of c.pages()) { console.error(p.url(), (await p.locator("[role=alert]").allInnerTexts().catch(() => [])).join(" | ")); } process.exitCode = 1; } finally {
  const errs = serverLog.split("\n").filter(Boolean); if (errs.length) console.log(`\nserver log (${errs.length} lines):\n${errs.slice(0, 25).map((l) => l.slice(0, 600)).join("\n")}`);
  await browser?.close(); await db.end(); kids.forEach((k) => k.kill());
}
