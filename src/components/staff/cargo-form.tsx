import { saveCargoCompany, saveCargoRate } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { FileUpload } from "@/components/forms/file-upload";
import { Check, Field, Input, Select, Textarea } from "@/components/ui/input";
import type { Database } from "@/lib/database.types";
import { localName } from "@/lib/format";
import type { Locale, T } from "@/lib/i18n/messages";

type Tables = Database["public"]["Tables"];
export const CargoCompanyForm = ({ c, categories, locale, t }: { c?: Tables["cargo_companies"]["Row"]; categories: Tables["product_categories"]["Row"][]; locale: Locale; t: T }) => (
  <ActionForm action={saveCargoCompany} className="grid gap-4 sm:grid-cols-2"><input type="hidden" name="id" value={c?.id ?? ""} />
    <Field label={t("field.name")}><Input name="name" required maxLength={120} defaultValue={c?.name} /></Field><Field label={t("staff.logo")}><FileUpload bucket="cargo-logos" folder="logos" name="logo_url" accept="image/jpeg,image/png,image/webp" publicUrl initial={c?.logo_url} /></Field>
    <Field label={t("field.phone")}><Input name="phone" maxLength={60} defaultValue={c?.phone ?? ""} /></Field><Field label={t("field.email")}><Input name="email" type="email" maxLength={200} defaultValue={c?.email ?? ""} /></Field>
    <Field label={t("field.website")} className="sm:col-span-2"><Input name="website" type="url" placeholder="https://" defaultValue={c?.website ?? ""} /></Field>
    <Field label={t("staff.warehouse")} hint={t("staff.warehouse_hint")}><Textarea name="china_warehouse_address" maxLength={500} defaultValue={c?.china_warehouse_address ?? ""} /></Field><Field label={t("cargo.mn_address")}><Textarea name="mongolia_address" maxLength={500} defaultValue={c?.mongolia_address ?? ""} /></Field>
    <fieldset className="sm:col-span-2"><legend className="text-sm font-medium">{t("cargo.categories")}</legend><p className="text-sm text-muted-foreground">{t("staff.categories_hint")}</p><div className="mt-1 grid grid-cols-2 sm:grid-cols-3">{categories.map((x) => <Check key={x.id} name="supported_category_ids[]" value={x.id} defaultChecked={c?.supported_category_ids.includes(x.id)} label={localName(x, locale)} />)}</div></fieldset>
    <Check name="is_active" defaultChecked={c?.is_active ?? true} label={t("staff.active")} /><Submit className="sm:justify-self-end">{t("common.save")}</Submit></ActionForm>
);
export const CargoRateForm = ({ r, companyId, t }: { r?: Tables["cargo_rates"]["Row"]; companyId: string; t: T }) => (
  <ActionForm action={saveCargoRate} reset={!r} className="grid grid-cols-2 items-end gap-3 md:grid-cols-4"><input type="hidden" name="id" value={r?.id ?? ""} /><input type="hidden" name="company_id" value={companyId} />
    <Field label={t("cargo.method")}><Select name="method" defaultValue={r?.method}>{(["air", "rail", "road", "sea_rail"] as const).map((m) => <option key={m} value={m}>{t(`method.${m}`)}</option>)}</Select></Field><Field label={`${t("cargo.price_kg")} (₮)`}><Input name="price_per_kg_mnt" type="number" min="0" required defaultValue={r?.price_per_kg_mnt} /></Field><Field label={`${t("cargo.min_weight")} (кг)`}><Input name="min_weight_kg" type="number" step="0.001" min="0" required defaultValue={r?.min_weight_kg ?? 0} /></Field>
    <div className="grid grid-cols-2 gap-2"><Field label={t("staff.days_min")}><Input name="days_min" type="number" min="0" required defaultValue={r?.days_min} /></Field><Field label={t("staff.days_max")}><Input name="days_max" type="number" min="0" required defaultValue={r?.days_max} /></Field></div>
    <Check name="is_active" defaultChecked={r?.is_active ?? true} label={t("staff.active")} /><Submit variant={r ? "outline" : "default"} className="justify-self-start">{t("common.save")}</Submit></ActionForm>
);
