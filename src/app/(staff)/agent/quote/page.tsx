import { saveQuote } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { VariantEditor } from "@/components/staff/variant-editor";
import { Check, Field, Input, Select, Textarea } from "@/components/ui/input";
import { Note, PageHead } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import { getCategories } from "@/lib/catalogue";
import { localName } from "@/lib/format";
import { getLocale, getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

const uuid = (v?: string) => (v && /^[0-9a-f-]{36}$/.test(v) ? v : null);

/** An agent confirms today's price from the original listing: for a request, an existing product, or a new link. */
export default async function QuotePage({ searchParams }: { searchParams: Promise<{ request?: string; product?: string }> }) {
  await requireRole("agent", "/agent/quote");
  const sp = await searchParams;
  const [t, locale, db, categories] = await Promise.all([getT(), getLocale(), supabaseServer(), getCategories()]);
  const { data: r } = uuid(sp.request) ? await db.from("sourcing_requests").select("*").eq("id", sp.request!).maybeSingle() : { data: null };
  let find = db.from("marketplace_products").select("*, seller:product_sellers(*), variants:product_variants(*)");
  const productId = r?.product_id ?? uuid(sp.product);
  if (productId) find = find.eq("id", productId); else if (r?.external_id) find = find.eq("marketplace_id", r.marketplace_id).eq("external_id", r.external_id); else find = find.limit(0);
  const { data: p } = await find.maybeSingle();
  const seller = p?.seller;
  return <div className="max-w-3xl"><PageHead title={t(p ? "staff.recheck" : "staff.add_product")} sub={t("staff.quote_sub")} />
    {r?.note && <Note className="mb-4">{t("staff.customer_note")}: {r.note}</Note>}{r && r.status !== "open" && <Note tone="warning" className="mb-4">{t("error.request_closed")}</Note>}
    <ActionForm action={saveQuote} className="grid gap-4 sm:grid-cols-2"><input type="hidden" name="request_id" value={r?.id ?? ""} />
      <Field label={t("staff.link")} hint={t("staff.link_hint")} className="sm:col-span-2"><Input name="url" required defaultValue={p?.url ?? r?.url} /></Field>
      <Field label={t("staff.original_title")} className="sm:col-span-2"><Input name="title_original" required maxLength={1000} defaultValue={p?.title_original ?? ""} /></Field>
      <Field label={t("staff.title_mn")} className="sm:col-span-2"><Input name="title_mn" maxLength={1000} defaultValue={p?.title_mn ?? ""} /></Field>
      <Field label={`${t("product.original_price")} (¥)`}><Input name="price_cny" type="number" step="0.01" min="0.01" required defaultValue={p?.price_cny ?? ""} /></Field>
      <Field label={`${t("quote.domestic")} (¥)`} hint={t("staff.blank_unknown")}><Input name="domestic_shipping_cny" type="number" step="0.01" min="0" defaultValue={p?.domestic_shipping_cny ?? ""} /></Field>
      <Field label={`${t("product.weight")} (кг)`} hint={t("staff.weight_hint")}><Input name="weight_kg" type="number" step="0.001" min="0" defaultValue={p?.weight_kg ?? ""} /></Field>
      <Field label={t("product.min_qty")}><Input name="min_order_quantity" type="number" min="1" required defaultValue={p?.min_order_quantity ?? 1} /></Field>
      <Field label={t("staff.category")} hint={t("staff.category_hint")}><Select name="category_id" defaultValue={p?.category_id ?? ""}><option value="">–</option>{categories.map((c) => <option key={c.id} value={c.id}>{localName(c, locale)}</option>)}</Select></Field>
      <Field label={t("product.purchases")} hint={t("staff.as_shown")}><Input name="sold" maxLength={60} defaultValue={p?.purchase_count_label ?? ""} /></Field>
      <input type="hidden" name="seller_id" value={seller?.external_id ?? ""} />
      <Field label={t("product.seller")}><Input name="seller_name" maxLength={300} defaultValue={seller?.name ?? ""} /></Field>
      <div className="grid grid-cols-2 gap-3"><Field label={t("product.seller_rating")}><Input name="seller_rating" type="number" step="0.01" min="0" defaultValue={seller?.rating ?? ""} /></Field><Field label={t("staff.scale")}><Input name="seller_scale" type="number" step="0.1" min="1" defaultValue={seller?.rating_scale ?? 5} /></Field></div>
      <Field label={t("staff.images")} hint={t("staff.images_hint")} className="sm:col-span-2"><Textarea name="images" defaultValue={p?.images.join("\n")} /></Field>
      <Field label={t("product.specs")} hint={t("staff.specs_hint")} className="sm:col-span-2"><Textarea name="specs" defaultValue={(p?.specs as { name: string; value: string }[] | undefined)?.map((s) => `${s.name}: ${s.value}`).join("\n")} /></Field>
      <div className="sm:col-span-2"><VariantEditor initial={p?.variants.filter((v) => v.is_active).map((v) => ({ external_id: v.external_id, name: v.name, price_cny: v.price_cny, stock: v.stock })) ?? []} /></div>
      <Field label={t("staff.note_visible")} className="sm:col-span-2"><Textarea name="agent_note" maxLength={1000} className="min-h-16" /></Field>
      <Check name="checked" required label={t("staff.i_checked")} className="sm:col-span-2" /><Submit className="justify-self-start">{t("staff.publish_price")}</Submit>
    </ActionForm></div>;
}
