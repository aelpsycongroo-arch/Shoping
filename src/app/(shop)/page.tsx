import Link from "next/link";
import { CargoTable } from "@/components/shop/cargo-table";
import { Composer } from "@/components/shop/composer";
import { ProductGrid } from "@/components/shop/product";
import { RouteLine } from "@/components/shop/route-line";
import { Empty } from "@/components/ui/misc";
import { getUser } from "@/lib/auth";
import { CARD, getCargo, getCategories, getMarketplaces, getPricing, productsByIds, type CardProduct } from "@/lib/catalogue";
import { localName } from "@/lib/format";
import { getLocale, getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Home() {
  const [t, locale, user, db, markets, categories, cargo, pricing] = await Promise.all([getT(), getLocale(), getUser(), supabaseServer(), getMarketplaces(), getCategories(), getCargo(), getPricing()]);
  const [trending, recommended, recent] = await Promise.all([
    db.rpc("trending_products", { p_limit: 10 }).select(CARD).then((r) => (r.data ?? []) as unknown as CardProduct[]),
    user ? db.rpc("recommended_products", { p_limit: 10 }).select(CARD).then((r) => (r.data ?? []) as unknown as CardProduct[]) : [],
    user ? db.from("product_views").select("product_id").order("viewed_at", { ascending: false }).limit(10).then((r) => productsByIds((r.data ?? []).map((v) => v.product_id))) : [],
  ]);
  const shared = { pricing, locale, t };
  return (
    <>
      <section className="bg-deep text-deep-foreground">
        <div className="mx-auto max-w-6xl px-4 pt-8 pb-10 sm:pt-14 sm:pb-16">
          <h1 className="max-w-3xl text-3xl sm:text-5xl">{t("home.title")}</h1>
          <p className="mt-3 max-w-2xl text-deep-muted sm:text-lg">{t("home.lead")}</p>
          <Composer className="mt-6 sm:mt-8" markets={markets.filter((m) => m.is_enabled).map(({ id, name }) => ({ id, name }))} />
        </div>
      </section>
      <div className="mx-auto max-w-6xl space-y-14 px-4 pt-10">
        <section aria-labelledby="cat">
          <h2 id="cat" className="mb-3">{t("home.categories")}</h2>
          <ul className="grid grid-cols-2 border-t sm:grid-cols-3 lg:grid-cols-5">
            {categories.map((c) => <li key={c.id}><Link href={`/search?c=${c.id}`} className="flex min-h-12 items-center border-b py-2 pr-3 text-sm hover:text-primary hover:underline">{localName(c, locale)}</Link></li>)}
          </ul>
        </section>
        <section aria-labelledby="trend">
          <h2 id="trend" className="mb-4">{t("home.trending")}</h2>
          {trending.length ? <ProductGrid products={trending} {...shared} /> : <Empty title={t("home.trending_empty")}>{t("home.trending_empty_hint")}</Empty>}
        </section>
        {recommended.length > 0 && <section><h2 className="mb-4">{t("home.recommended")}</h2><ProductGrid products={recommended} {...shared} /></section>}
        {recent.length > 0 && <section><h2 className="mb-4">{t("home.recent")}</h2><ProductGrid products={recent} {...shared} /></section>}
        <section aria-labelledby="how">
          <div className="mb-6 flex flex-wrap items-baseline justify-between gap-3"><h2 id="how">{t("home.how")}</h2><Link href="/guide" className="text-sm text-primary hover:underline">{t("home.how_more")}</Link></div>
          <RouteLine stops={([1, 2, 3, 4, 5] as const).map((n) => ({ label: t(`guide.s${n}`), detail: t(`guide.s${n}_short`) }))} />
        </section>
        <section aria-labelledby="cargo">
          <h2 id="cargo" className="mb-4">{t("home.cargo")}</h2>
          <CargoTable cargo={cargo} t={t} />
        </section>
      </div>
    </>
  );
}
