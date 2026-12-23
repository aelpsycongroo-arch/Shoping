import { z } from "zod";

export const MARKETPLACES = ["taobao", "pinduoduo", "1688", "alibaba"] as const;
export type Marketplace = (typeof MARKETPLACES)[number];
export const isMarketplace = (v: unknown): v is Marketplace => MARKETPLACES.includes(v as Marketplace);

const httpsUrl = z.string().transform((u) => (u.startsWith("//") ? `https:${u}` : u.replace(/^http:/, "https:"))).pipe(z.url({ protocol: /^https$/ }));
/** One bad image URL should not cost us the product. */
export const imageList = z.array(z.unknown()).transform((a) => a.flatMap((u) => { const r = httpsUrl.safeParse(u); return r.success ? [r.data] : []; }));

const price = z.number().positive().max(9_999_999);
const count = z.number().int().nonnegative();

/** Null means "the source did not tell us". Adapters must never substitute a default. */
export const normalizedProduct = z.object({
  marketplace_id: z.enum(MARKETPLACES),
  external_id: z.string().min(1).max(300),
  url: httpsUrl,
  title_original: z.string().min(1).max(1000),
  title_en: z.string().max(1000).nullish(),
  images: imageList.default([]),
  price_cny: price.nullish(),
  price_is_live: z.boolean().default(false),
  available: z.boolean().default(true),
  specs: z.array(z.object({ name: z.string(), value: z.string() })).default([]),
  seller: z.object({ external_id: z.string(), name: z.string().nullish(), rating: z.number().nonnegative().nullish(), rating_scale: z.number().positive().nullish() }).nullish(),
  rating: z.number().min(0).max(5).nullish(),
  purchase_count: count.nullish(),
  purchase_count_label: z.string().max(60).nullish(),
  review_count: count.nullish(),
  min_order_quantity: z.number().int().positive().optional(),
  domestic_shipping_cny: z.number().nonnegative().nullish(),
  weight_kg: z.number().positive().max(9999).nullish(),
  variants: z.array(z.object({
    external_id: z.string().min(1), name: z.string().min(1), price_cny: price.nullish(), stock: count.nullish(), image_url: z.string().nullish(),
  })).optional(),
  source: z.string(),
});
export type NormalizedProduct = z.infer<typeof normalizedProduct>;

export const normalizedReview = z.object({
  external_id: z.string().min(1),
  rating: z.number().min(0).max(5).nullish(),
  body: z.string().trim().min(1).max(5000),
  photos: imageList.default([]),
  reviewed_at: z.iso.datetime({ offset: true }).nullish(),
});
export type NormalizedReview = z.infer<typeof normalizedReview>;

export type Capabilities = { search: boolean; product: boolean; reviews: boolean; imageSearch: boolean };
export type SearchQuery = { query: string; page?: number; pageSize?: number; maxPriceCny?: number };
export type ImageQuery = { base64: string; mediaType: "image/jpeg" | "image/png" | "image/webp"; pageSize?: number };

export interface MarketplaceAdapter {
  readonly marketplace: Marketplace;
  /** e.g. "gateway", "1688-open", "pdd-ddk", "none" */
  readonly provider: string;
  readonly capabilities: Capabilities;
  search(q: SearchQuery): Promise<NormalizedProduct[]>;
  getProduct(id: string): Promise<NormalizedProduct | null>;
  /** Only called when capabilities.reviews is true. */
  getReviews(id: string, limit: number): Promise<NormalizedReview[]>;
  searchByImage(q: ImageQuery): Promise<NormalizedProduct[]>;
}

export class ProviderError extends Error {
  constructor(public readonly provider: string, message: string, public readonly retryable = false, options?: ErrorOptions) {
    super(`${provider}: ${message}`, options);
    this.name = "ProviderError";
  }
}
