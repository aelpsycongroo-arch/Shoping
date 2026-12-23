import { notFound } from "next/navigation";
import { deleteConfig } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { CargoCompanyForm, CargoRateForm } from "@/components/staff/cargo-form";
import { PageHead, Panel } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import { getCategories } from "@/lib/catalogue";
import { getLocale, getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function CargoCompany({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole("admin", `/admin/cargo/${id}`);
  const [t, locale, db, categories] = await Promise.all([getT(), getLocale(), supabaseServer(), getCategories()]);
  const { data: c } = await db.from("cargo_companies").select("*, rates:cargo_rates(*)").eq("id", id).maybeSingle();
  if (!c) notFound();
  const { rates, ...company } = c;
  const del = (table: string, rowId: string) => <ActionForm action={deleteConfig} confirm={t("staff.delete_confirm")}><input type="hidden" name="id" value={rowId} /><input type="hidden" name="table" value={table} /><Submit variant="ghost" size="sm">{t("common.delete")}</Submit></ActionForm>;
  return <div className="space-y-5"><PageHead title={c.name}>{del("cargo_companies", c.id)}</PageHead><Panel><CargoCompanyForm key={c.updated_at} c={company} categories={categories} locale={locale} t={t} /></Panel>
    <Panel title={t("staff.rates")}><div className="space-y-5 divide-y">{rates.map((r) => <div key={`${r.id}${r.updated_at}`} className="space-y-1 pb-4"><CargoRateForm r={r} companyId={c.id} t={t} />{del("cargo_rates", r.id)}</div>)}<div><h3 className="mb-3">{t("staff.add_rate")}</h3><CargoRateForm companyId={c.id} t={t} /></div></div></Panel></div>;
}
