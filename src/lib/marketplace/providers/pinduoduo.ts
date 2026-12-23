import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { fetchJson } from "../http";
import { normalizedProduct, ProviderError, type MarketplaceAdapter, type NormalizedProduct, type SearchQuery } from "../types";

/** Official Duoduo Jinbao affiliate API. Not yet run against the live service: see docs/INTEGRATIONS.md. */
type Config = { clientId: string; clientSecret: string; pid: string };

export function pddSign(params: Record<string, string>, secret: string) {
  const base = secret + Object.keys(params).sort().map((k) => k + params[k]).join("") + secret;
  return createHash("md5").update(base, "utf8").digest("hex").toUpperCase();
}

const goods = z.looseObject({
  goods_id: z.union([z.string(), z.number()]).transform(String).nullish(),
  goods_sign: z.string().nullish(),
  goods_name: z.string(),
  goods_image_url: z.string().nullish(), goods_thumbnail_url: z.string().nullish(),
  goods_gallery_urls: z.array(z.string()).nullish(),
  min_group_price: z.number().positive().nullish(), // fen
  mall_id: z.union([z.string(), z.number()]).transform(String).nullish(),
  mall_name: z.string().nullish(),
  sales_tip: z.string().nullish(),
});

export class PinduoduoAdapter implements MarketplaceAdapter {
  readonly marketplace = "pinduoduo" as const;
  readonly provider = "pdd-ddk";
  readonly capabilities = { search: true, product: true, reviews: false, imageSearch: false };
  constructor(private readonly cfg: Config) {}

  private async call(type: string, extra: Record<string, string>, key: string) {
    const params: Record<string, string> = {
      type, client_id: this.cfg.clientId, timestamp: String(Math.floor(Date.now() / 1000)), data_type: "JSON", version: "V1", pid: this.cfg.pid, ...extra,
    };
    params.sign = pddSign(params, this.cfg.clientSecret);
    const raw = (await fetchJson(this.provider, "https://gw-api.pinduoduo.com/api/router", {
      method: "POST", retry: true, headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams(params).toString(),
    })) as Record<string, Record<string, unknown> | undefined>;
    if (raw.error_response) throw new ProviderError(this.provider, String(raw.error_response.error_msg ?? raw.error_response.error_code));
    if (!raw[key]) throw new ProviderError(this.provider, "unexpected response shape");
    return raw[key];
  }

  private map(x: unknown): NormalizedProduct[] {
    const g = goods.safeParse(x);
    if (!g.success) return [];
    const d = g.data;
    // Newer responses hide goods_id and identify the product by goods_sign.
    const id = d.goods_id && d.goods_id !== "0" ? d.goods_id : d.goods_sign;
    if (!id) return [];
    const p = normalizedProduct.safeParse({
      marketplace_id: "pinduoduo", external_id: id,
      url: `https://mobile.yangkeduo.com/goods.html?${id === d.goods_sign ? "goods_sign" : "goods_id"}=${encodeURIComponent(id)}`,
      title_original: d.goods_name,
      images: d.goods_gallery_urls?.length ? d.goods_gallery_urls : [d.goods_image_url ?? d.goods_thumbnail_url],
      price_cny: d.min_group_price ? d.min_group_price / 100 : null,
      seller: d.mall_id ? { external_id: d.mall_id, name: d.mall_name } : null,
      purchase_count_label: d.sales_tip, source: this.provider,
    });
    return p.success ? [p.data] : [];
  }

  async search(q: SearchQuery) {
    const r = await this.call("pdd.ddk.goods.search", {
      keyword: q.query, page: String(q.page ?? 1), page_size: String(Math.min(Math.max(q.pageSize ?? 20, 10), 100)),
      ...(q.maxPriceCny ? { range_list: JSON.stringify([{ range_id: 0, range_from: 0, range_to: Math.floor(q.maxPriceCny * 100) }]) } : {}),
    }, "goods_search_response");
    return (Array.isArray(r.goods_list) ? r.goods_list : []).flatMap((g) => this.map(g));
  }
  async getProduct(id: string) {
    if (/^\d+$/.test(id)) {
      // The detail call needs goods_sign; searching by the product link is the documented way to look up a plain id.
      const found = await this.search({ query: `https://mobile.yangkeduo.com/goods.html?goods_id=${id}`, pageSize: 10 });
      return found.find((p) => p.external_id === id) ?? null;
    }
    const r = await this.call("pdd.ddk.goods.detail", { goods_sign: id }, "goods_detail_response");
    return this.map(Array.isArray(r.goods_details) ? r.goods_details[0] : null)[0] ?? null;
  }
  getReviews = () => Promise.reject(new ProviderError(this.provider, "reviews are not offered by this API"));
  searchByImage = () => Promise.reject(new ProviderError(this.provider, "image search is not offered by this API"));
}
