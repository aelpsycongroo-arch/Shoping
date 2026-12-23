import Link from "next/link";
import { CargoCompanyForm } from "@/components/staff/cargo-form";
import { Badge, Empty, PageHead, Panel, Table } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import { getCategories } from "@/lib/catalogue";
import { getLocale, getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Cargo() {
  await requireRole("admin", "/admin/cargo");
  const [t, locale, db, categories] = await Promise.all([getT(), getLocale(), supabaseServer(), getCategories()]);
  const { data } = await db.from("cargo_companies").select("id, name, phone, is_active, rates:cargo_rates(id)").order("name");
  return <div className="space-y-6"><PageHead title={t("nav.cargo")} />{!data?.length ? <Empty title={t("cargo.none")} /> : <Table head={[t("cargo.company"), t("field.phone"), t("staff.rates"), t("order.status")]}>{data.map((c) => <tr key={c.id}><td><Link href={`/admin/cargo/${c.id}`} className="font-medium text-primary hover:underline">{c.name}</Link></td><td className="num">{c.phone}</td><td className="num">{c.rates.length}</td><td><Badge tone={c.is_active ? "success" : "neutral"}>{t(c.is_active ? "staff.active" : "staff.inactive")}</Badge></td></tr>)}</Table>}<Panel title={t("staff.add_cargo")}><CargoCompanyForm categories={categories} locale={locale} t={t} /></Panel></div>;
}
