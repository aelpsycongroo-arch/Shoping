"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { parseForm, run, type ActionState } from "@/lib/action";
import { llm } from "@/lib/ai/provider";
import { analyseReviews } from "@/lib/ai/reviews";
import { translateReviews } from "@/lib/ai/translate";
import { actionUser } from "@/lib/auth";
import { AppError, unwrap } from "@/lib/errors";
import { parseMarketplaceUrl } from "@/lib/marketplace/url";
import { rateLimit } from "@/lib/rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

const optionalId = z.preprocess((v) => v || null, z.uuid().nullable());

export async function requestQuote(_: ActionState, fd: FormData) {
  return run("requestQuote", async () => {
    const user = await actionUser();
    const { url, note } = parseForm(z.object({ url: z.string().max(2000), note: z.string().max(1000).optional() }), fd);
    const link = parseMarketplaceUrl(url);
    if (!link) throw new AppError("bad_link");
    await rateLimit("request", user.id, 20, 86_400);
    unwrap(await (await supabaseServer()).from("sourcing_requests").insert({ user_id: user.id, marketplace_id: link.marketplace, external_id: link.externalId, url: link.url, note: note || null }));
    redirect("/account/requests");
  });
}

/** Asks an agent to re-check a listed product's price and stock. */
export async function requestCheck(_: ActionState, fd: FormData) {
  return run("requestCheck", async () => {
    const user = await actionUser();
    const { product_id } = parseForm(z.object({ product_id: z.uuid() }), fd);
    const db = await supabaseServer();
    const p = unwrap(await db.from("marketplace_products").select("id, marketplace_id, external_id, url").eq("id", product_id).maybeSingle());
    if (!p) throw new AppError("not_found");
    const { count } = await db.from("sourcing_requests").select("id", { count: "exact", head: true }).eq("user_id", user.id).eq("product_id", p.id).eq("status", "open");
    if (count) return "request.already";
    await rateLimit("request", user.id, 20, 86_400);
    unwrap(await db.from("sourcing_requests").insert({ user_id: user.id, marketplace_id: p.marketplace_id, external_id: p.external_id, url: p.url, product_id: p.id }));
    return "request.sent";
  });
}

export async function addToCart(_: ActionState, fd: FormData) {
  return run("addToCart", async () => {
    await actionUser();
    const v = parseForm(z.object({ product_id: z.uuid(), variant_id: optionalId.optional(), quantity: z.coerce.number().int().min(1).max(999) }), fd);
    const db = await supabaseServer();
    const variant = v.variant_id ?? null;
    if (!variant) {
      const { count } = await db.from("product_variants").select("id", { count: "exact", head: true }).eq("product_id", v.product_id).eq("is_active", true);
      if (count) throw new AppError("variant_required");
    }
    const cart = unwrap(await db.from("shopping_carts").select("id").single());
    unwrap(await db.from("cart_items").upsert({ cart_id: cart.id, product_id: v.product_id, variant_id: variant, quantity: v.quantity }, { onConflict: "cart_id,product_id,variant_id" }));
    revalidatePath("/", "layout");
    return "cart.added";
  });
}

export async function updateCartItem(_: ActionState, fd: FormData) {
  return run("updateCartItem", async () => {
    await actionUser();
    const v = parseForm(z.object({ id: z.uuid(), quantity: z.coerce.number().int().min(0).max(999) }), fd);
    const items = (await supabaseServer()).from("cart_items");
    unwrap(v.quantity === 0 ? await items.delete().eq("id", v.id) : await items.update({ quantity: v.quantity }).eq("id", v.id));
    revalidatePath("/", "layout");
  });
}

export async function toggleSaved(_: ActionState, fd: FormData) {
  return run("toggleSaved", async () => {
    const user = await actionUser();
    const v = parseForm(z.object({ product_id: z.uuid(), saved: z.enum(["0", "1"]) }), fd);
    const table = (await supabaseServer()).from("saved_products");
    unwrap(v.saved === "1" ? await table.delete().eq("product_id", v.product_id).eq("user_id", user.id) : await table.upsert({ user_id: user.id, product_id: v.product_id }));
    revalidatePath(`/p/${v.product_id}`);
    return v.saved === "1" ? "saved.removed" : "saved.added";
  });
}

export async function readReviews(_: ActionState, fd: FormData) {
  return run("readReviews", async () => {
    const user = await actionUser();
    const v = parseForm(z.object({ product_id: z.uuid(), what: z.enum(["analyse", "translate"]) }), fd);
    await rateLimit("reviews", user.id, 30, 86_400);
    const model = await llm();
    if (v.what === "analyse") { if (!(await analyseReviews(model, v.product_id))) throw new AppError("no_reviews"); }
    else await translateReviews(model, v.product_id);
    revalidatePath(`/p/${v.product_id}`);
  });
}
