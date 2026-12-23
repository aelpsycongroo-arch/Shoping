/** Display estimates for cards and AI context. The binding amounts come from the database (app.compute_quote). */
export type Fee = { code: string; kind: string; value: number; min_mnt: number };
export type CargoOption = { price_per_kg_mnt: number; min_weight_kg: number };
export type PricingContext = { rate: number | null; fees: Fee[]; cargo: CargoOption | null };
export type Estimate = { item_mnt: number | null; delivered_mnt: number | null; cargo_included: boolean };

export function estimate(p: { price_cny: number | null; domestic_shipping_cny: number | null; weight_kg: number | null }, ctx: PricingContext, qty = 1): Estimate {
  if (p.price_cny == null || ctx.rate == null) return { item_mnt: null, delivered_mnt: null, cargo_included: false };
  const items = Math.ceil(round(p.price_cny * qty * ctx.rate));
  const fees = ctx.fees.reduce((s, f) => s + Math.max(Math.ceil(round(f.kind === "percent" ? (items * f.value) / 100 : f.value)), f.min_mnt), 0);
  const domestic = Math.ceil(round((p.domestic_shipping_cny ?? 0) * ctx.rate));
  const cargo = ctx.cargo && p.weight_kg != null ? Math.ceil(round(Math.max(p.weight_kg * qty, ctx.cargo.min_weight_kg) * ctx.cargo.price_per_kg_mnt)) : null;
  return { item_mnt: items, delivered_mnt: items + fees + domestic + (cargo ?? 0), cargo_included: cargo != null };
}

// 0.1 * 3 style float noise would otherwise be rounded up a whole tögrög.
const round = (n: number) => Math.round(n * 1e6) / 1e6;
