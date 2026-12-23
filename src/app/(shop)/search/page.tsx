import { after } from "next/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Composer } from "@/components/shop/composer";
import { ProductGrid } from "@/components/shop/product";
import { RequestForm } from "@/components/shop/request-form";
import { SourceNotes } from "@/components/shop/source-notes";
import { Empty, Note, PageHead } from "@/components/ui/misc";
import { aiConfigured, llm } from "@/lib/ai/provider";
import { translateQuery } from "@/lib/ai/query";
import { translateTitles } from "@/lib/ai/translate";
import { getUser } from "@/lib/auth";
import { getCategories, getMarketplaces, getPricing, productsByIds } from "@/lib/catalogue";
import { errorCode, logError } from "@/lib/errors";
import { localName } from "@/lib/format";
import { getLocale, getT } from "@/lib/i18n/server";
import { enabledMarketplaces, importProduct, searchMarketplaces, type SearchOutcome } from "@/lib/marketplace/service";
import { isMarketplace } from "@/lib/marketplace/types";
import { parseMarketplaceUrl, type ParsedUrl } from "@/lib/marketplace/url";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export const maxDuration = 60;
export async function generateMetadata() { return { title: (await getT())("nav.search"), robots: { index: false } }; }

type Params = { q?: string; m?: string; c?: string; ids?: string };
const UUID = /^[0-9a-f-]{36}$/;

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const raw = await searchParams;
  const one = (k: string) => { const v = raw[k]; return (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 2000) || undefined; };
  const p: Params = { q: one("q"), m: one("m"), c: one("c"), ids: one("ids") };
  const [t, markets] = await Promise.all([getT(), getMarketplaces()]);
  return (
    <div className="mx-auto max-w-6xl px-4 py-6">
      <h1 className="sr-only">{t("nav.search")}</h1>
      <Composer key={JSON.stringify(p)} className="border" initialMode="search" initialQuery={p.q} initialMarkets={p.m?.split(",").filter(isMarketplace)} markets={markets.filter((m) => m.is_enabled).map(({ id, name }) => ({ id, name }))} />
      <div className="mt-8">
        <Suspense key={JSON.stringify(p)} fallback={<Skeleton label={t("search.loading")} />}><Results {...p} /></Suspense>
      </div>
    </div>
  );
}

const Skeleton = ({ label }: { label: string }) => (
  <div role="status"><p className="mb-4 text-muted-foreground">{label}</p>
    <div aria-hidden className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{Array.from({ length: 10 }, (_, i) => <div key={i} className="aspect-[3/5] animate-pulse rounded-lg bg-muted" />)}</div></div>
);

async function Results({ q, m, c, ids }: Params) {
  const [t, locale, pricing, categories] = await Promise.all([getT(), getLocale(), getPricing(), getCategories()]);
  const link = q ? parseMarketplaceUrl(q) : null;
  if (link) return <LinkResult link={link} />;
  if (q && /https?:\/\//.test(q)) return <Empty title={t("search.bad_link")}>{t("search.bad_link_hint")}</Empty>;

  const db = await supabaseServer();
  const enabled = await enabledMarketplaces();
  const chosen = m ? enabled.filter((x) => m.split(",").includes(x)) : enabled;
  const category = categories.find((x) => x.id === c);
  const live: SearchOutcome = { productIds: (ids ?? "").split(",").filter((x) => UUID.test(x)).slice(0, 60), sources: [] };
  let limited = false;
  const terms: string[] = q ? [q] : [];

  if (q || category) {
    try {
      await rateLimit("search", await clientIp(), 30, 600);
      const tr = q ? await translateQuery(q) : null;
      if (tr) terms.push(tr.zh, tr.en);
      const found = await searchMarketplaces(chosen, { query: tr?.zh ?? q ?? category!.name_zh, pageSize: 20 });
      live.productIds.push(...found.productIds);
      live.sources = found.sources;
    } catch (e) {
      limited = errorCode(e) === "rate_limited";
      if (!limited) logError("search", e);
    }
  }
  const own = await db.rpc("search_catalogue", { p_terms: [...new Set(terms)], p_marketplaces: chosen, p_category: category?.id, p_limit: 40 }).select("id");
  const all = [...new Set([...live.productIds, ...(own.data ?? []).map((x) => x.id)])].slice(0, 60);
  const products = await productsByIds(all);
  const untranslated = products.filter((x) => !x.title_mn).map((x) => x.id);
  if (untranslated.length && aiConfigured()) after(async () => { try { await translateTitles(await llm(), untranslated); } catch (e) { logError("search.titles", e); } });

  return (
    <>
      <PageHead title={category ? localName(category, locale) : q ? `“${q}”` : t("search.all")} sub={t("search.count", { n: products.length })} />
      {limited && <Note tone="warning" className="mb-4">{t("error.rate_limited")}</Note>}
      <SourceNotes sources={live.sources} t={t} />
      {products.length ? <ProductGrid products={products} pricing={pricing} locale={locale} t={t} /> : <Empty title={t("search.empty")}><p>{t("search.empty_hint")}</p></Empty>}
    </>
  );
}

async function LinkResult({ link }: { link: ParsedUrl }) {
  const [t, user] = await Promise.all([getT(), getUser()]);
  if (link.externalId) {
    const { data: known } = await supabaseAdmin().from("marketplace_products").select("id").eq("marketplace_id", link.marketplace).eq("external_id", link.externalId).maybeSingle();
    if (known) redirect(`/p/${known.id}`);
    let id: string | null = null;
    try {
      await rateLimit("import", await clientIp(), 30, 600);
      id = await importProduct(link.marketplace, link.externalId);
    } catch (e) { logError("search.import", e, { marketplace: link.marketplace }); }
    if (id) redirect(`/p/${id}`);
  }
  return <RequestForm link={link} signedIn={Boolean(user)} t={t} />;
}
