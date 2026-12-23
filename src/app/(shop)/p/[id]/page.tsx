import { ExternalLink, Heart } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { cache } from "react";
import { readReviews, requestCheck, toggleSaved } from "@/app/actions/shop";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { BuyBox } from "@/components/shop/buy-box";
import { MARKET_NAMES, ProductImage, sellerRating, StatusBadge } from "@/components/shop/product";
import { ReviewFindings } from "@/components/shop/review-findings";
import { Badge, Note, Rows } from "@/components/ui/misc";
import { aiConfigured } from "@/lib/ai/provider";
import { getUser } from "@/lib/auth";
import { analysisOf, CARD, getPricing, type CardProduct } from "@/lib/catalogue";
import { logError } from "@/lib/errors";
import { cny, date, kg, mnt, productTitle } from "@/lib/format";
import type { Key } from "@/lib/i18n/messages";
import { getLocale, getT } from "@/lib/i18n/server";
import { adapterFor } from "@/lib/marketplace/registry";
import { importProduct } from "@/lib/marketplace/service";
import type { Marketplace } from "@/lib/marketplace/types";
import { estimate } from "@/lib/pricing";
import { rateLimit } from "@/lib/rate-limit";
import { supabaseServer } from "@/lib/supabase/server";

type Full = CardProduct & { url: string; external_id: string; specs: { name: string; value: string }[]; source: string; last_fetched_at: string; price_verified_at: string | null;
  variants: { id: string; name: string; price_cny: number | null; stock: number | null; is_active: boolean }[] };

const load = cache(async (id: string): Promise<Full | null> => {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await (await supabaseServer()).from("marketplace_products").select(`${CARD}, url, external_id, specs, source, last_fetched_at, price_verified_at, variants:product_variants(id, name, price_cny, stock, is_active)`).eq("id", id).maybeSingle();
  return data as unknown as Full | null;
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const p = await load((await params).id);
  return p ? { title: productTitle(p, await getLocale()) } : {};
}

const isStale = (at: string) => Date.now() - Date.parse(at) > 6 * 3_600_000;

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [p, t, locale, user, pricing, db] = await Promise.all([load(id), getT(), getLocale(), getUser(), getPricing(), supabaseServer()]);
  if (!p) notFound();
  const market = p.marketplace_id as Marketplace;
  const [{ data: reviews }, saved] = await Promise.all([
    db.from("product_reviews").select("id, rating, body, body_mn, photos, reviewed_at").eq("product_id", id).order("rating", { nullsFirst: false }).order("id").limit(20),
    user ? db.from("saved_products").select("product_id").eq("product_id", id).maybeSingle().then((r) => Boolean(r.data)) : false,
    user ? db.from("product_views").upsert({ user_id: user.id, product_id: id, viewed_at: new Date().toISOString() }) : null,
  ]);
  if (p.source !== "agent" && isStale(p.last_fetched_at) && adapterFor(market).capabilities.product)
    after(async () => { try { await rateLimit("refresh", id, 1, 3600); await importProduct(market, p.external_id); } catch (e) { logError("product.refresh", e); } });

  const title = productTitle(p, locale);
  const variants = p.variants.filter((v) => v.is_active);
  const est = estimate(p, pricing, p.min_order_quantity);
  const analysis = analysisOf(p);
  const na = t("common.not_provided");
  const ai = aiConfigured();
  const untranslated = locale === "mn" && ai && (reviews ?? []).some((r) => !r.body_mn);

  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-10">
        <div>
          <ProductImage src={p.images[0]} alt={title} eager className="rounded-lg" />
          {p.images.length > 1 && <ul className="mt-2 grid grid-cols-5 gap-2">{p.images.slice(1, 11).map((src, i) => <li key={src}><a href={src} target="_blank" rel="noopener noreferrer" aria-label={t("product.photo", { n: i + 2 })}><ProductImage src={src} alt="" className="rounded-md" /></a></li>)}</ul>}
        </div>
        <div className="space-y-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5"><Badge>{MARKET_NAMES[market]}</Badge><StatusBadge status={p.effective_status} t={t} /></div>
            <h1 className="text-2xl">{title}</h1>
            {p.title_original && p.title_original !== title && <p lang="zh" className="text-sm text-muted-foreground">{p.title_original}</p>}
          </div>
          <div>
            <p className="num text-3xl font-semibold">{est.item_mnt != null ? mnt(estimate(p, pricing).item_mnt) : cny(p.price_cny)}</p>
            <p className="num text-muted-foreground">{t("product.original_price")}: {p.price_cny != null ? cny(p.price_cny) : na}{pricing.rate && ` · 1¥ = ${pricing.rate}₮`}</p>
            {est.delivered_mnt != null && <p className="mt-2 text-sm">{t(est.cargo_included ? "product.delivered" : "product.delivered_no_cargo", { price: mnt(est.delivered_mnt), n: p.min_order_quantity })}</p>}
            {pricing.rate == null && <p className="mt-2 text-sm text-muted-foreground">{t("product.no_rate")}</p>}
          </div>

          {p.effective_status === "ready"
            ? user ? <BuyBox productId={p.id} variants={variants} min={p.min_order_quantity} rate={pricing.rate} />
              : <Link href={`/login?next=/p/${p.id}`} className="inline-flex h-12 items-center rounded-md bg-primary px-6 font-medium text-primary-foreground hover:bg-primary/90">{t("product.sign_in_to_buy")}</Link>
            : p.effective_status === "unavailable" ? <Note tone="danger">{t("product.unavailable_hint")}</Note>
              : <Note tone="warning" className="space-y-3"><p>{t("product.needs_check_hint")}</p>
                {user ? <ActionForm action={requestCheck}><input type="hidden" name="product_id" value={p.id} /><Submit>{t("product.request_check")}</Submit></ActionForm>
                  : <Link className="font-medium underline" href={`/login?next=/p/${p.id}`}>{t("product.sign_in_to_check")}</Link>}</Note>}

          <div className="flex flex-wrap items-center gap-4 text-sm">
            {user && <ActionForm action={toggleSaved}><input type="hidden" name="product_id" value={p.id} /><input type="hidden" name="saved" value={saved ? "1" : "0"} /><Submit variant="outline"><Heart className={saved ? "fill-current text-destructive" : ""} />{t(saved ? "saved.remove" : "saved.add")}</Submit></ActionForm>}
            <a href={p.url} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex min-h-10 items-center gap-1.5 text-primary hover:underline">{t("product.open_original")}<ExternalLink className="size-4" /></a>
          </div>

          <Rows className="border-y" rows={[
            { k: t("product.seller"), v: p.seller?.name ?? na }, { k: t("product.seller_rating"), v: sellerRating(p.seller) ?? na },
            { k: t("product.rating"), v: p.rating != null ? `${p.rating}/5` : na }, { k: t("product.purchases"), v: p.purchase_count?.toLocaleString("en-US") ?? p.purchase_count_label ?? na },
            { k: t("product.weight"), v: p.weight_kg != null ? kg(p.weight_kg) : na }, { k: t("product.min_qty"), v: p.min_order_quantity },
            { k: t("product.price_verified"), v: p.price_verified_at ? date(p.price_verified_at, true) : t("product.not_verified") },
            { k: t("product.source"), v: `${t(p.source === "agent" ? "product.source_agent" : "product.source_provider")}, ${date(p.last_fetched_at, true)}` },
          ]} />
        </div>
      </div>

      <div className="mt-12 grid gap-12 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)]">
        <section>
          <h2 className="mb-4">{t("reviews.title")}</h2>
          {!reviews?.length ? <Note>{t(p.reviews_status === "none" ? "reviews.none" : "reviews.unavailable_long")}</Note> : (
            <div className="space-y-6">
              {analysis ? <ReviewFindings analysis={analysis} total={p.review_analysis!.reviews_analysed} locale={locale} t={t} />
                : ai && user && <ActionForm action={readReviews}><input type="hidden" name="product_id" value={p.id} /><input type="hidden" name="what" value="analyse" /><Submit>{t("reviews.analyse")}</Submit></ActionForm>}
              <div className="flex flex-wrap items-center justify-between gap-2"><h3>{t("reviews.latest")}</h3>
                {untranslated && user && <ActionForm action={readReviews}><input type="hidden" name="product_id" value={p.id} /><input type="hidden" name="what" value="translate" /><Submit variant="outline" size="sm">{t("reviews.translate")}</Submit></ActionForm>}</div>
              <ul className="divide-y">{reviews.map((r) => (
                <li key={r.id} className="space-y-2 py-4"><p className="num text-sm text-muted-foreground">{r.rating != null ? `${r.rating}/5` : t("reviews.no_score")} · {date(r.reviewed_at)}</p>
                  {locale === "mn" && r.body_mn ? <><p>{r.body_mn}</p><p lang="zh" className="text-sm text-muted-foreground">{r.body}</p></> : <p lang="zh">{r.body}</p>}
                  {r.photos.length > 0 && <div className="flex gap-2">{r.photos.slice(0, 4).map((src) => <a key={src} href={src} target="_blank" rel="noopener noreferrer" className="w-20"><ProductImage src={src} alt={t("reviews.photo")} className="rounded-md" /></a>)}</div>}</li>
              ))}</ul>
            </div>
          )}
        </section>
        <section><h2 className="mb-4">{t("product.specs")}</h2>{p.specs.length ? <Rows rows={p.specs.map((s) => ({ k: s.name, v: s.value }))} /> : <Note>{t("product.no_specs" as Key)}</Note>}</section>
      </div>
    </div>
  );
}
