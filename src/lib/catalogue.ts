import "server-only";
import { cache } from "react";
import type { Database } from "@/lib/database.types";
import { getUser } from "@/lib/auth";
import type { ReviewAnalysis } from "@/lib/ai/schemas";
import type { PricingContext } from "@/lib/pricing";
import { supabaseServer } from "@/lib/supabase/server";

export const CARD = "id, marketplace_id, title_original, title_mn, title_en, images, price_cny, domestic_shipping_cny, weight_kg, rating, purchase_count, purchase_count_label, review_count, reviews_status, min_order_quantity, category_id, effective_status, seller:product_sellers(name, rating, rating_scale), review_analysis:product_review_analyses(analysis, reviews_analysed)" as const;

type Row = Database["public"]["Tables"]["marketplace_products"]["Row"];
export type CardProduct = Pick<Row, "id" | "marketplace_id" | "title_original" | "title_mn" | "title_en" | "images" | "price_cny" | "domestic_shipping_cny" | "weight_kg" | "rating" | "purchase_count" | "purchase_count_label" | "review_count" | "reviews_status" | "min_order_quantity" | "category_id"> & {
  effective_status: Row["purchase_status"] | null;
  seller: { name: string | null; rating: number | null; rating_scale: number | null } | null;
  review_analysis: { analysis: unknown; reviews_analysed: number } | null;
};
export const analysisOf = (p: Pick<CardProduct, "review_analysis">) => (p.review_analysis?.analysis as ReviewAnalysis | undefined) ?? null;

export const getPricing = cache(async (): Promise<PricingContext & { rateAt: string | null }> => {
  const [db, user] = await Promise.all([supabaseServer(), getUser()]);
  const [rate, fees, cheapest, profile] = await Promise.all([
    db.from("exchange_rates").select("rate, effective_at").lte("effective_at", new Date().toISOString()).order("effective_at", { ascending: false }).limit(1).maybeSingle(),
    db.from("platform_fees").select("code, kind, value, min_mnt").eq("is_active", true),
    db.from("cargo_rates").select("price_per_kg_mnt, min_weight_kg, company:cargo_companies!inner(is_active)").eq("is_active", true).eq("company.is_active", true).order("price_per_kg_mnt").limit(1).maybeSingle(),
    user ? db.from("profiles").select("rate:cargo_rates(price_per_kg_mnt, min_weight_kg, is_active)").eq("id", user.id).maybeSingle() : null,
  ]);
  const preferred = profile?.data?.rate;
  return { rate: rate.data?.rate ?? null, rateAt: rate.data?.effective_at ?? null, fees: fees.data ?? [], cargo: preferred?.is_active ? preferred : cheapest.data };
});

/** Keeps the given order. */
export async function productsByIds(ids: string[]): Promise<CardProduct[]> {
  if (!ids.length) return [];
  const { data } = await (await supabaseServer()).from("marketplace_products").select(CARD).in("id", ids);
  const m = new Map((data as CardProduct[] | null ?? []).map((p) => [p.id, p]));
  return ids.flatMap((id) => m.get(id) ?? []);
}

export const getCategories = cache(async () => (await (await supabaseServer()).from("product_categories").select("*").order("sort")).data ?? []);
export const getMarketplaces = cache(async () => (await (await supabaseServer()).from("marketplaces").select("*").order("sort")).data ?? []);
export const getCargo = cache(async () =>
  (await (await supabaseServer()).from("cargo_companies").select("*, rates:cargo_rates(*)").eq("is_active", true).eq("rates.is_active", true).order("name")).data ?? []);
