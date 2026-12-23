import "server-only";
import { createHmac } from "node:crypto";
import { z } from "zod";
import { logError } from "@/lib/errors";
import { fetchJson } from "../http";
import { normalizedProduct, ProviderError, type MarketplaceAdapter, type NormalizedProduct, type SearchQuery } from "../types";

/**
 * Official 1688 open platform, cross-border solution (com.alibaba.fenxiao.crossborder).
 * Field names follow published material and have not been checked against a live response: see docs/INTEGRATIONS.md.
 * Every field is optional here, so a rename shows up as "not provided", never as a wrong value.
 */
const NS = "com.alibaba.fenxiao.crossborder";
type Config = { appKey: string; appSecret: string; accessToken: string };

export function oceanSign(path: string, params: Record<string, string>, secret: string) {
  const base = path + Object.entries(params).map(([k, v]) => k + v).sort().join("");
  return createHmac("sha1", secret).update(base, "utf8").digest("hex").toUpperCase();
}

const num = z.coerce.number().positive().nullish().catch(null);
const str = z.string().nullish().catch(null);
const envelope = z.object({
  result: z.object({ success: z.union([z.boolean(), z.string()]).optional(), message: str, code: z.union([z.string(), z.number()]).nullish(), result: z.unknown() }),
});
const searchHit = z.looseObject({
  offerId: z.union([z.string(), z.number()]).transform(String),
  subject: z.string(), subjectTrans: str, imageUrl: str,
  priceInfo: z.looseObject({ price: num }).nullish().catch(null),
  monthSold: num, tradeScore: num,
});
const detail = z.looseObject({
  offerId: z.union([z.string(), z.number()]).transform(String),
  subject: z.string(), subjectTrans: str, status: str,
  productImage: z.looseObject({ images: z.array(z.string()) }).nullish().catch(null),
  productAttribute: z.array(z.looseObject({ attributeName: z.string(), value: z.string() })).nullish().catch(null),
  productSaleInfo: z.looseObject({ priceRangeList: z.array(z.looseObject({ startQuantity: num, price: num })).nullish().catch(null) }).nullish().catch(null),
  productSkuInfos: z.array(z.looseObject({
    skuId: z.union([z.string(), z.number()]).transform(String), price: num, amountOnSale: z.coerce.number().int().nonnegative().nullish().catch(null),
    skuAttributes: z.array(z.looseObject({ value: str, skuImageUrl: str })).nullish().catch(null),
  })).nullish().catch(null),
  productShippingInfo: z.looseObject({ weight: num }).nullish().catch(null),
  minOrderQuantity: num, sellerOpenId: str, tradeScore: num,
});

const score = (n: number | null | undefined) => (n != null && n <= 5 ? n : null);
const offerUrl = (id: string) => `https://detail.1688.com/offer/${id}.html`;

export class Ali1688Adapter implements MarketplaceAdapter {
  readonly marketplace = "1688" as const;
  readonly provider = "1688-open";
  // The solution returns a product score but no review text.
  readonly capabilities = { search: true, product: true, reviews: false, imageSearch: false };
  constructor(private readonly cfg: Config) {}

  private async call(api: string, param: string, value: object) {
    const path = `param2/1/${NS}/${api}/${this.cfg.appKey}`;
    const params: Record<string, string> = { [param]: JSON.stringify(value), access_token: this.cfg.accessToken, _aop_timestamp: String(Date.now()) };
    params._aop_signature = oceanSign(path, params, this.cfg.appSecret);
    const raw = await fetchJson(this.provider, `https://gw.open.1688.com/openapi/${path}`, {
      method: "POST", retry: true, headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params).toString(),
    });
    const r = envelope.safeParse(raw);
    if (!r.success) throw new ProviderError(this.provider, `unexpected response: ${JSON.stringify(raw).slice(0, 200)}`);
    if (String(r.data.result.success) === "false") throw new ProviderError(this.provider, r.data.result.message ?? `code ${r.data.result.code}`);
    return r.data.result.result;
  }

  async search(q: SearchQuery) {
    const raw = await this.call("product.search.keywordQuery", "offerQueryParam", {
      keyword: q.query, beginPage: q.page ?? 1, pageSize: Math.min(q.pageSize ?? 20, 50), country: "en",
      ...(q.maxPriceCny ? { priceEnd: String(q.maxPriceCny) } : {}),
    });
    const page = z.looseObject({ data: z.array(z.unknown()).nullish() }).safeParse(raw);
    if (!page.success) throw new ProviderError(this.provider, "unexpected search result");
    return (page.data.data ?? []).flatMap((x): NormalizedProduct[] => {
      const h = searchHit.safeParse(x);
      if (!h.success) { logError("1688.search", h.error); return []; }
      const p = normalizedProduct.safeParse({
        marketplace_id: "1688", external_id: h.data.offerId, url: offerUrl(h.data.offerId), title_original: h.data.subject, title_en: h.data.subjectTrans,
        images: [h.data.imageUrl], price_cny: h.data.priceInfo?.price, price_is_live: true, rating: score(h.data.tradeScore),
        purchase_count_label: h.data.monthSold ? `30d: ${h.data.monthSold}` : null, source: this.provider,
      });
      return p.success ? [p.data] : [];
    });
  }

  async getProduct(id: string) {
    const raw = await this.call("product.search.queryProductDetail", "offerDetailParam", { offerId: id, country: "en" });
    if (raw == null) return null;
    const r = detail.safeParse(raw);
    if (!r.success) throw new ProviderError(this.provider, "unexpected product detail");
    const d = r.data;
    const skus = d.productSkuInfos?.filter((s) => s.price);
    const prices = [...(skus ?? []).map((s) => s.price!), ...(d.productSaleInfo?.priceRangeList ?? []).flatMap((p) => p.price ?? [])];
    return normalizedProduct.parse({
      marketplace_id: "1688", external_id: d.offerId, url: offerUrl(d.offerId), title_original: d.subject, title_en: d.subjectTrans,
      images: d.productImage?.images ?? [],
      // Highest tier: the price at the smallest quantity.
      price_cny: prices.length ? Math.max(...prices) : null, price_is_live: true,
      available: d.status == null || d.status === "published",
      specs: (d.productAttribute ?? []).map((a) => ({ name: a.attributeName, value: a.value })),
      seller: d.sellerOpenId ? { external_id: d.sellerOpenId } : null,
      rating: score(d.tradeScore), min_order_quantity: d.minOrderQuantity ? Math.ceil(d.minOrderQuantity) : undefined,
      weight_kg: d.productShippingInfo?.weight,
      variants: skus?.map((s) => ({
        external_id: s.skuId, name: s.skuAttributes?.flatMap((a) => a.value ?? []).join(" / ") || s.skuId, price_cny: s.price, stock: s.amountOnSale,
        image_url: s.skuAttributes?.find((a) => a.skuImageUrl)?.skuImageUrl ?? null,
      })),
      source: this.provider,
    });
  }
  getReviews = () => Promise.reject(new ProviderError(this.provider, "reviews are not offered by this API"));
  searchByImage = () => Promise.reject(new ProviderError(this.provider, "image search is not implemented"));
}
