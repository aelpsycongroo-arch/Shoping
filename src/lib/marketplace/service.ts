import "server-only";
import { cache } from "react";
import type { Json } from "@/lib/database.types";
import { logError, unwrap } from "@/lib/errors";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { adapterFor } from "./registry";
import { isMarketplace, type ImageQuery, type Marketplace, type NormalizedProduct, type NormalizedReview, type SearchQuery } from "./types";

export type SourceState = "ok" | "not_connected" | "failed";
export type SearchOutcome = { productIds: string[]; sources: { marketplace: Marketplace; state: SourceState }[] };

export const enabledMarketplaces = cache(async (): Promise<Marketplace[]> => {
  const { data } = await supabaseAdmin().from("marketplaces").select("id").eq("is_enabled", true).order("sort");
  return (data ?? []).map((m) => m.id).filter(isMarketplace);
});

export async function ingest(p: NormalizedProduct, extra: { reviews?: NormalizedReview[]; reviews_status?: "retrieved" | "none" | "unavailable" } = {}) {
  return unwrap(await supabaseAdmin().rpc("ingest_product", { p: { ...p, ...extra } as unknown as Json }));
}

async function fanOut(marketplaces: Marketplace[], can: "search" | "imageSearch", run: (m: Marketplace) => Promise<NormalizedProduct[]>): Promise<SearchOutcome> {
  const results = await Promise.all(marketplaces.map(async (marketplace) => {
    if (!adapterFor(marketplace).capabilities[can]) return { marketplace, state: "not_connected" as const, ids: [] };
    try {
      const saved = await Promise.allSettled((await run(marketplace)).map((p) => ingest(p)));
      for (const s of saved) if (s.status === "rejected") logError("ingest", s.reason, { marketplace });
      return { marketplace, state: "ok" as const, ids: saved.flatMap((s) => (s.status === "fulfilled" ? [s.value] : [])) };
    } catch (e) {
      // One marketplace being down must not hide the others.
      logError("marketplace.search", e, { marketplace });
      return { marketplace, state: "failed" as const, ids: [] };
    }
  }));
  // Interleave so the first marketplace does not fill the page.
  const productIds: string[] = [];
  for (let i = 0; i < Math.max(0, ...results.map((r) => r.ids.length)); i++)
    for (const r of results) if (r.ids[i] && !productIds.includes(r.ids[i])) productIds.push(r.ids[i]);
  return { productIds, sources: results.map(({ marketplace, state }) => ({ marketplace, state })) };
}

export const searchMarketplaces = (marketplaces: Marketplace[], q: SearchQuery) =>
  fanOut(marketplaces, "search", (m) => adapterFor(m).search(q));
export const searchMarketplacesByImage = (marketplaces: Marketplace[], q: ImageQuery) =>
  fanOut(marketplaces, "imageSearch", (m) => adapterFor(m).searchByImage(q));

/** Fetches details and, where offered, reviews. Returns null when the marketplace is not connected or has no such product. */
export async function importProduct(marketplace: Marketplace, externalId: string): Promise<string | null> {
  const a = adapterFor(marketplace);
  if (!a.capabilities.product) return null;
  const product = await a.getProduct(externalId);
  if (!product) return null;
  let reviews: NormalizedReview[] | undefined;
  if (a.capabilities.reviews) {
    try { reviews = await a.getReviews(externalId, 60); } catch (e) { logError("marketplace.reviews", e, { marketplace }); }
  }
  return ingest(product, reviews ? { reviews, reviews_status: reviews.length ? "retrieved" : "none" } : {});
}
