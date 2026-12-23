import Link from "next/link";
import { notFound } from "next/navigation";
import { AssistantRunner } from "@/components/shop/assistant-runner";
import { MARKET_NAMES, ProductImage, sellerRating, StatusBadge } from "@/components/shop/product";
import { ReviewFindings } from "@/components/shop/review-findings";
import { SourceNotes } from "@/components/shop/source-notes";
import { Badge, Empty, Note, PageHead, Panel, Rows } from "@/components/ui/misc";
import type { AssistantResult } from "@/lib/ai/schemas";
import { requireUser } from "@/lib/auth";
import { analysisOf, getMarketplaces, getPricing, productsByIds } from "@/lib/catalogue";
import { cny, mnt, productTitle } from "@/lib/format";
import { getLocale, getT } from "@/lib/i18n/server";
import { estimate } from "@/lib/pricing";
import { supabaseServer } from "@/lib/supabase/server";

export async function generateMetadata() { return { title: (await getT())("nav.assistant") }; }

export default async function ResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/assistant/${id}`);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [t, locale, db, pricing, markets] = await Promise.all([getT(), getLocale(), supabaseServer(), getPricing(), getMarketplaces()]);
  const { data: rec } = await db.from("ai_recommendations").select("*").eq("id", id).maybeSingle();
  if (!rec || rec.status === "failed") notFound();
  const r = rec.result as unknown as AssistantResult;
  const products = new Map((await productsByIds([...new Set(r.picks.flatMap((p) => p.product_ids))])).map((p) => [p.id, p]));
  const na = t("common.not_provided");
  const again = <AssistantRunner auto={false} initialQuery={rec.query} initialMarkets={[]} markets={markets.filter((x) => x.is_enabled).map(({ id: mid, name }) => ({ id: mid, name }))} label={t("assistant.refine")} />;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <PageHead title={r.summary} sub={r.considered ? t("assistant.considered", { n: r.considered }) : undefined} />
      {(r.requirements.length > 0 || r.budget_mnt) && <ul className="flex flex-wrap gap-1.5">{r.budget_mnt && <li><Badge tone="info" className="num">{t("assistant.budget", { n: mnt(r.budget_mnt) })}</Badge></li>}{r.requirements.map((x) => <li key={x}><Badge className="whitespace-normal">{x}</Badge></li>)}</ul>}
      {r.clarification && <Note tone="info" className="text-base">{r.clarification}</Note>}
      <SourceNotes sources={r.sources} t={t} />
      {rec.status === "no_results" && <Empty title={t("assistant.no_results")}><p>{t("assistant.no_results_hint")}</p></Empty>}
      {r.note && <Note>{r.note}</Note>}

      {r.picks.map((pick) => {
        const items = pick.product_ids.flatMap((x) => products.get(x) ?? []);
        if (items.length !== pick.product_ids.length) return null;
        const est = items.map((p) => estimate(p, pricing, p.min_order_quantity));
        const total = est.every((e) => e.delivered_mnt != null) ? est.reduce((s, e) => s + e.delivered_mnt!, 0) : null;
        const cargo = est.every((e) => e.cargo_included);
        return (
          <Panel key={pick.kind} title={t(`pick.${pick.kind}`)} action={<p className="num sm:text-right"><span className="text-lg font-semibold">{total != null ? mnt(total) : t("product.no_rate_short")}</span>{total != null && <span className="block text-sm text-muted-foreground">{t(cargo ? "assistant.delivered" : "assistant.delivered_no_cargo")}</span>}</p>}>
            {pick.over_budget && <Note tone="warning" className="mb-4">{t("assistant.over_budget")}</Note>}
            <p className="max-w-prose">{pick.why}</p>
            <div className="mt-5 space-y-6">{items.map((p) => {
              const a = analysisOf(p);
              return (
                <article key={p.id} className="grid gap-4 border-t pt-5 sm:grid-cols-[9rem_1fr]">
                  <Link href={`/p/${p.id}`} className="block max-w-36"><ProductImage src={p.images[0]} alt="" className="rounded-md" /></Link>
                  <div className="space-y-3">
                    <div className="space-y-1"><div className="flex flex-wrap gap-1"><Badge>{MARKET_NAMES[p.marketplace_id]}</Badge><StatusBadge status={p.effective_status} t={t} /></div>
                      <h3><Link href={`/p/${p.id}`} className="hover:underline">{productTitle(p, locale)}</Link></h3></div>
                    <Rows rows={[{ k: t("product.original_price"), v: p.price_cny != null ? cny(p.price_cny) : na }, { k: t("product.price_mnt"), v: mnt(estimate(p, pricing).item_mnt) },
                      { k: t("product.seller_rating"), v: sellerRating(p.seller) ?? na }, { k: t("product.purchases"), v: p.purchase_count?.toLocaleString("en-US") ?? p.purchase_count_label ?? na }]} />
                    {a ? <ReviewFindings analysis={a} total={p.review_analysis!.reviews_analysed} locale={locale} t={t} /> : <Note>{t(p.reviews_status === "none" ? "reviews.none" : "reviews.unavailable_long")}</Note>}
                  </div>
                </article>
              );
            })}</div>
            <div className="mt-6 grid gap-5 border-t pt-5 sm:grid-cols-3">
              <List title={t("assistant.facts")} items={pick.facts} none={t("assistant.none")} /><List title={t("assistant.assumptions")} items={pick.assumptions} none={t("assistant.none")} /><List title={t("assistant.problems")} items={pick.problems} none={t("assistant.none")} />
            </div>
            {pick.compatibility.status !== "not_applicable" && <Note tone={pick.compatibility.status === "compatible" ? "success" : "warning"} className="mt-5"><strong className="font-semibold">{t(`compat.${pick.compatibility.status}`)}</strong> {pick.compatibility.note}</Note>}
          </Panel>
        );
      })}
      <section className="border-t pt-8">{again}</section>
    </div>
  );
}

const List = ({ title, items, none }: { title: string; items: string[]; none: string }) => (
  <div><h3 className="mb-1.5">{title}</h3>{items.length ? <ul className="list-disc space-y-1 pl-4 text-sm">{items.map((x, i) => <li key={i}>{x}</li>)}</ul> : <p className="text-sm text-muted-foreground">{none}</p>}</div>
);
