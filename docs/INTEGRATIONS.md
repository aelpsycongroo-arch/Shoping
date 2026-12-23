# Integration feasibility and setup

Assessed December 2026. "Unverified" means the code follows public documentation or published SDKs but **has never run against the live service**, because no credentials were available.

| Integration | Route | What you must obtain | Reviews? | Status |
| --- | --- | --- | --- | --- |
| Any marketplace | Agent quotes a pasted link | One purchasing agent | Agent does not enter reviews | **Works today, tested** |
| 1688 | Official open platform, `com.alibaba.fenxiao.crossborder` | Enterprise developer account, approval for the cross-border solution, app key + secret + access token | No review text, only a score | Implemented, unverified |
| Pinduoduo | Official Duoduo Jinbao affiliate API | Developer account, promotion slot (`pid`) | No review text | Implemented, unverified |
| Taobao / Tmall | Authorised provider through the gateway contract | A contract with a provider | Depends on provider | Contract implemented, no provider connected |
| Alibaba.com | Authorised provider through the gateway contract | A contract with a provider | Depends on provider | Contract implemented, no provider connected |
| Automated purchasing | Gateway contract `/v1/purchases` | A provider authorised to buy for you | n/a | Contract implemented, no provider connected |
| QPay | Merchant API v2 | Merchant contract: username, password, invoice code | n/a | Implemented, unverified |
| Bank transfer | Staff confirm against the statement | A bank account | n/a | **Works today, tested** |
| Claude | Anthropic API | API key | n/a | Implemented; pipeline tested with a stub, not with the live model |

## The important limitation: review text

None of the official APIs above return customer review text. Review analysis needs an authorised data provider that supplies it, connected through the gateway. Until then the app says reviews are unavailable and recommends on specifications, price and scores only.

Several commercial services (OTAPI, Onebound and similar) offer Taobao, 1688 and Pinduoduo data including reviews. We did not bundle one: how they obtain the data and whether they are licensed is not something we could confirm. Ask for that in writing before signing, then put a small shim in front of the service that speaks the contract below.

We do not scrape, solve CAPTCHAs, or automate marketplace logins.

## Choosing a source per marketplace

`src/lib/marketplace/registry.ts` picks the first that is configured:

1. Gateway: `GATEWAY_<MARKETPLACE>_URL` and `GATEWAY_<MARKETPLACE>_KEY` (`TAOBAO`, `PINDUODUO`, `1688`, `ALIBABA`)
2. Official client: `ALI1688_*` or `PDD_*`
3. Not connected: search skips it and says so; links go to an agent

Admin → Marketplaces shows which source is active. Turn on "trust provider price" only when prices are live and contractually reliable. Otherwise an agent confirms each price before it can be ordered.

## Gateway contract

All calls are `POST {base}{path}` with JSON and `Authorization: Bearer {key}`. Responses are validated; anything that does not match is treated as unavailable. Omit or null a field you do not have. **Never fill in a default.**

| Path | Request | Response |
| --- | --- | --- |
| `/v1/search` | `{marketplace, query, page, page_size, max_price_cny?}` | `{items: Product[]}` |
| `/v1/image-search` | `{marketplace, image_base64, media_type, page_size}` | `{items: Product[]}` |
| `/v1/product` | `{marketplace, id}` | `{item: Product \| null}` |
| `/v1/reviews` | `{marketplace, id, page_size}` | `{items: Review[]}` |
| `/v1/purchases` | `{marketplace, product_id, sku_id, quantity, max_unit_price_cny, client_reference}` + `Idempotency-Key` header | `Purchase` |
| `/v1/purchases/status` | `{client_reference}` | `Purchase` |

```ts
Product  = { id, url, title, title_en?, images?: string[], price_cny?, price_is_live?: boolean, available?: boolean,
             specs?: {name, value}[], seller?: {id, name?, rating?, rating_scale?}, rating? /* 0-5 */,
             purchase_count?, purchase_count_label?, review_count?, min_order_quantity?, domestic_shipping_cny?,
             weight_kg?, variants?: {id, name, price_cny?, stock?, image_url?}[] }
Review   = { id, rating? /* 0-5 */, body, photos?: string[], reviewed_at? /* ISO 8601 */ }
Purchase = { status: "submitted" | "confirmed" | "failed", marketplace_order_number?, unit_price_cny?, shipping_cny?, message? }
```

Send `confirmed` only when the marketplace order exists and is paid. The platform marks an item purchased on that basis alone. `Idempotency-Key` must be honoured: the same key must never buy twice. After a timeout the platform records the attempt as *unknown* and blocks any retry until the status call or an administrator resolves it.

### Writing a new adapter

Implement `MarketplaceAdapter` in `src/lib/marketplace/types.ts`, return `NormalizedProduct`, and register it in `registry.ts`. Tests in `tests/unit/providers.test.ts` show the expected mapping.

## QPay

Set `QPAY_BASE_URL`, `QPAY_USERNAME`, `QPAY_PASSWORD`, `QPAY_INVOICE_CODE` and `PAYMENT_CALLBACK_SECRET`. Start on the sandbox, `https://merchant-sandbox.qpay.mn`.

QPay does not sign its callback. Ours carries an HMAC we generate, and even a valid callback is only a prompt: the server then asks QPay's `/v2/payment/check` what was paid. A scheduled job (daily by default, see DEPLOYMENT.md) re-checks pending invoices in case a callback was lost. Refunds are made in QPay or by bank transfer and then recorded with their reference.

## Sources

- 1688 cross-border endpoints: [third-party skill listing](https://github.com/LeoYeAI/agent-master-skills/blob/main/skills/1688-product-search/SKILL.md), [1688 solution notes](https://open.1688.com/solution/solutionDetail.htm?solutionKey=1697014160788); signature from the [`@qzsy/alibaba-sdk-core`](https://www.npmjs.com/package/@qzsy/alibaba-sdk-core) package
- Pinduoduo: [`pdd.ddk.goods.search` field list](https://taoke.space/docs/pdd.ddk.goods.search.html), signature from [`pdd.js`](https://www.npmjs.com/package/pdd.js)
- QPay: [developer.qpay.mn](https://developer.qpay.mn/), [`@mnpay/qpay`](https://www.npmjs.com/package/@mnpay/qpay) type definitions
- OTAPI provider list: [docs.otapi.net](https://docs.otapi.net/en/Documentations/Method/BatchSearchItemsFrame)

The vendors' own documentation sites were not reachable from the build environment. Compare field names with the official documents when you first connect each one.
