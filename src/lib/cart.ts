import "server-only";
import { supabaseServer } from "@/lib/supabase/server";
import { unwrap } from "@/lib/errors";

export type Quote = {
  exchange_rate: number; exchange_rate_at: string;
  lines: { item_id: string; quantity: number; unit_price_cny: number | null; line_mnt: number | null; problem: string | null }[];
  problems: { item_id: string; code: string }[];
  items_total_cny: number; items_total_mnt: number; domestic_shipping_mnt: number; domestic_shipping_unknown: boolean;
  fees: { code: string; name_mn: string; name_en: string; name_zh: string; amount_mnt: number }[]; fees_total_mnt: number;
  estimated_weight_kg: number | null; cargo_estimate_mnt: number | null; cargo_prepaid: boolean; total_estimate_mnt: number; payable_now_mnt: number;
};

export async function getCart() {
  return unwrap(await (await supabaseServer()).from("cart_items").select("id, quantity, product:marketplace_products(id, marketplace_id, title_original, title_mn, title_en, images, min_order_quantity, category_id), variant:product_variants(name, image_url)").order("created_at"));
}
export type CartItem = Awaited<ReturnType<typeof getCart>>[number];

/** Same calculation the order will use. Returns a code instead of throwing so pages can explain it. */
export async function getQuote(itemIds: string[], cargoRateId?: string): Promise<{ quote: Quote | null; error: string | null }> {
  const { data, error } = await (await supabaseServer()).rpc("quote_cart", { p_item_ids: itemIds, p_cargo_rate_id: cargoRateId });
  return error ? { quote: null, error: error.message } : { quote: data as unknown as Quote, error: null };
}
