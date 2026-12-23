import { ImageOff } from "lucide-react";
import Link from "next/link";
import { Badge } from "@/components/ui/misc";
import { analysisOf, type CardProduct } from "@/lib/catalogue";
import { cny, mnt, productTitle } from "@/lib/format";
import type { Locale, T } from "@/lib/i18n/messages";
import { estimate, type PricingContext } from "@/lib/pricing";
import { cn } from "@/lib/utils";

export const MARKET_NAMES: Record<string, string> = { taobao: "Taobao", pinduoduo: "Pinduoduo", "1688": "1688", alibaba: "Alibaba" };

/** Marketplace images live on many CDNs, so they load directly from the source and without a referrer. */
export const ProductImage = ({ src, alt, className, eager }: { src?: string | null; alt: string; className?: string; eager?: boolean }) =>
  src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading={eager ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" className={cn("aspect-square w-full bg-muted object-cover", className)} />
  ) : (
    <span className={cn("grid aspect-square w-full place-items-center bg-muted text-muted-foreground", className)}><ImageOff aria-hidden className="size-6" /><span className="sr-only">{alt}</span></span>
  );

export const sellerRating = (s: CardProduct["seller"]) => (s?.rating != null ? `${s.rating}${s.rating_scale ? `/${s.rating_scale}` : ""}` : null);

export const StatusBadge = ({ status, t }: { status: string | null; t: T }) =>
  status === "ready" ? <Badge tone="success">{t("product.ready")}</Badge>
    : status === "unavailable" ? <Badge tone="danger">{t("product.unavailable")}</Badge>
      : <Badge tone="warning">{t("product.needs_check")}</Badge>;

/** One line saying what buyers report, or plainly that nobody could read reviews. */
export function ReviewLine({ p, locale, t }: { p: CardProduct; locale: Locale; t: T }) {
  const a = analysisOf(p);
  if (!a) return <>{t(p.reviews_status === "retrieved" ? "reviews.not_analysed" : p.reviews_status === "none" ? "reviews.none" : "reviews.unavailable")}</>;
  const top = a.complaints[0];
  return top ? <>{t("reviews.top_complaint", { text: top.text[locale], n: top.mentions, total: p.review_analysis!.reviews_analysed })}</> : <>{a.summary[locale]}</>;
}

export function ProductCard({ p, pricing, locale, t }: { p: CardProduct; pricing: PricingContext; locale: Locale; t: T }) {
  const est = estimate(p, pricing);
  const title = productTitle(p, locale);
  return (
    <Link href={`/p/${p.id}`} className="group flex flex-col overflow-hidden rounded-lg border bg-card transition-colors hover:border-primary/50">
      <ProductImage src={p.images[0]} alt="" />
      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex flex-wrap gap-1"><Badge>{MARKET_NAMES[p.marketplace_id]}</Badge>{p.effective_status !== "ready" && <StatusBadge status={p.effective_status} t={t} />}</div>
        <h3 className="line-clamp-2 font-sans text-sm leading-snug font-medium group-hover:underline">{title}</h3>
        <p className="num mt-auto pt-1"><span className="text-lg font-semibold">{est.item_mnt != null ? mnt(est.item_mnt) : cny(p.price_cny)}</span>{est.item_mnt != null && <span className="ml-1.5 text-sm text-muted-foreground">{cny(p.price_cny)}</span>}</p>
        <p className="text-xs text-muted-foreground">{t("product.seller_rating")}: {sellerRating(p.seller) ?? t("common.not_provided")}</p>
        <p className="line-clamp-2 border-t pt-1.5 text-xs text-muted-foreground"><ReviewLine p={p} locale={locale} t={t} /></p>
      </div>
    </Link>
  );
}

export const ProductGrid = ({ products, ...rest }: { products: CardProduct[]; pricing: PricingContext; locale: Locale; t: T }) => (
  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{products.map((p) => <ProductCard key={p.id} p={p} {...rest} />)}</div>
);
