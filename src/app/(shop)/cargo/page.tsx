import { CargoTable } from "@/components/shop/cargo-table";
import { PageHead, Panel, Rows } from "@/components/ui/misc";
import { getCargo, getCategories } from "@/lib/catalogue";
import { localName } from "@/lib/format";
import { getLocale, getT } from "@/lib/i18n/server";

export async function generateMetadata() { return { title: (await getT())("nav.cargo") }; }

export default async function CargoPage() {
  const [t, locale, cargo, categories] = await Promise.all([getT(), getLocale(), getCargo(), getCategories()]);
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
      <PageHead title={t("nav.cargo")} sub={t("cargo.intro")} />
      <CargoTable cargo={cargo} t={t} />
      {cargo.map((c) => (
        <Panel key={c.id} title={c.name}>
          <Rows rows={[
            { k: t("field.phone"), v: c.phone ?? "–" }, c.email && { k: t("field.email"), v: c.email }, c.website && { k: t("field.website"), v: <a className="text-primary hover:underline" href={c.website} rel="noopener noreferrer" target="_blank">{c.website}</a> },
            { k: t("cargo.mn_address"), v: c.mongolia_address ?? "–" },
            { k: t("cargo.categories"), v: c.supported_category_ids.length ? categories.filter((x) => c.supported_category_ids.includes(x.id)).map((x) => localName(x, locale)).join(", ") : t("cargo.all_categories") },
          ].map((r) => r || null)} />
        </Panel>
      ))}
    </div>
  );
}
