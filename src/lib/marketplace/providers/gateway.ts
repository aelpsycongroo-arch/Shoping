import "server-only";
import { z } from "zod";
import { logError } from "@/lib/errors";
import { fetchJson } from "../http";
import { normalizedProduct, normalizedReview, ProviderError, type ImageQuery, type Marketplace, type MarketplaceAdapter, type NormalizedProduct, type NormalizedReview, type SearchQuery } from "../types";

const loose = z.record(z.string(), z.unknown());
const list = z.object({ items: z.array(loose) });

/** Speaks the contract in docs/INTEGRATIONS.md, for any authorised provider. */
export class GatewayAdapter implements MarketplaceAdapter {
  readonly provider = "gateway";
  readonly capabilities = { search: true, product: true, reviews: true, imageSearch: true };
  constructor(readonly marketplace: Marketplace, private readonly base: string, private readonly key: string) {}

  post(path: string, body: object, o: { headers?: Record<string, string>; retry?: boolean; timeoutMs?: number } = {}) {
    return fetchJson(this.provider, this.base.replace(/\/$/, "") + path, {
      method: "POST", retry: o.retry ?? true, timeoutMs: o.timeoutMs,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${this.key}`, ...o.headers },
      body: JSON.stringify({ marketplace: this.marketplace, ...body }),
    });
  }

  private product(raw: Record<string, unknown>): NormalizedProduct | null {
    const { id, title, seller, variants, ...rest } = raw as Record<string, unknown> & { seller?: Record<string, unknown> | null; variants?: Record<string, unknown>[] | null };
    const r = normalizedProduct.safeParse({
      ...rest, marketplace_id: this.marketplace, external_id: String(id ?? ""), title_original: title,
      images: rest.images ?? [], specs: rest.specs ?? [], source: this.provider,
      seller: seller?.id != null ? { ...seller, external_id: String(seller.id) } : null,
      variants: variants?.map((v) => ({ ...v, external_id: String(v.id ?? "") })),
    });
    if (!r.success) logError("gateway.product", r.error, { marketplace: this.marketplace });
    return r.success ? r.data : null;
  }
  private products(raw: unknown) {
    const r = list.safeParse(raw);
    if (!r.success) throw new ProviderError(this.provider, "unexpected response shape");
    return r.data.items.flatMap((x) => this.product(x) ?? []);
  }

  search = async (q: SearchQuery) =>
    this.products(await this.post("/v1/search", { query: q.query, page: q.page ?? 1, page_size: q.pageSize ?? 20, max_price_cny: q.maxPriceCny }));
  searchByImage = async (q: ImageQuery) =>
    this.products(await this.post("/v1/image-search", { image_base64: q.base64, media_type: q.mediaType, page_size: q.pageSize ?? 20 }));

  async getProduct(id: string) {
    const r = z.object({ item: loose.nullable() }).safeParse(await this.post("/v1/product", { id }));
    if (!r.success) throw new ProviderError(this.provider, "unexpected response shape");
    return r.data.item && this.product(r.data.item);
  }
  async getReviews(id: string, limit: number): Promise<NormalizedReview[]> {
    const r = list.safeParse(await this.post("/v1/reviews", { id, page_size: limit }));
    if (!r.success) throw new ProviderError(this.provider, "unexpected response shape");
    return r.data.items.flatMap((x) => {
      const v = normalizedReview.safeParse({ ...x, external_id: String(x.id ?? ""), photos: x.photos ?? [] });
      return v.success ? [v.data] : [];
    });
  }
}
