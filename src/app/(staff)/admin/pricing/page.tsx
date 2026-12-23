import { deleteConfig, saveFee, setExchangeRate } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Check, Field, Input, Select } from "@/components/ui/input";
import { Note, PageHead, Panel, Rows } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import type { Database } from "@/lib/database.types";
import { date } from "@/lib/format";
import type { T } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

const FeeForm = ({ f, t }: { f?: Database["public"]["Tables"]["platform_fees"]["Row"]; t: T }) => <ActionForm action={saveFee} reset={!f} className="grid gap-3 sm:grid-cols-3"><input type="hidden" name="id" value={f?.id ?? ""} />
  <Field label={t("staff.fee_mn")}><Input name="name_mn" required defaultValue={f?.name_mn} /></Field><Field label={t("staff.fee_en")}><Input name="name_en" required defaultValue={f?.name_en} /></Field><Field label={t("staff.fee_zh")}><Input name="name_zh" required defaultValue={f?.name_zh} /></Field>
  <Field label={t("staff.fee_kind")}><Select name="kind" defaultValue={f?.kind ?? "percent"}><option value="percent">{t("staff.fee_percent")}</option><option value="fixed">{t("staff.fee_fixed")}</option></Select></Field><Field label={t("staff.fee_value")}><Input name="value" type="number" step="0.01" min="0" required defaultValue={f?.value} /></Field><Field label={`${t("staff.fee_min")} (₮)`}><Input name="min_mnt" type="number" min="0" required defaultValue={f?.min_mnt ?? 0} /></Field>
  <Field label={t("staff.fee_code")} hint={t("staff.fee_code_hint")}><Input name="code" required pattern="[a-z_]{2,40}" defaultValue={f?.code} /></Field><Check name="is_active" defaultChecked={f?.is_active ?? true} label={t("staff.active")} className="self-center" /><Submit variant={f ? "outline" : "default"} className="self-center justify-self-start">{t("common.save")}</Submit></ActionForm>;

export default async function Pricing() {
  await requireRole("admin", "/admin/pricing");
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  const [{ data: rates }, { data: fees }] = await Promise.all([db.from("exchange_rates").select("*").order("effective_at", { ascending: false }).limit(15), db.from("platform_fees").select("*").order("code")]);
  return <div className="space-y-5"><PageHead title={t("staff.pricing")} sub={t("staff.pricing_sub")} />
    <Panel title={t("quote.rate")}>{!rates?.length && <Note tone="warning" className="mb-4">{t("error.no_exchange_rate")}</Note>}<ActionForm key={rates?.[0]?.id} action={setExchangeRate} className="flex flex-wrap items-end gap-3"><Field label={t("staff.rate_label")}><Input name="rate" type="number" step="0.0001" min="0.0001" required defaultValue={rates?.[0]?.rate} /></Field><Field label={t("staff.rate_source")}><Input name="source" maxLength={120} placeholder="Mongolbank" /></Field><Submit>{t("staff.rate_set")}</Submit></ActionForm>
      {rates && rates.length > 0 && <Rows className="mt-5 border-t" rows={rates.map((r) => ({ k: `${date(r.effective_at, true)}, ${r.source}`, v: `${r.rate}₮` }))} />}</Panel>
    <Panel title={t("staff.fees")}><div className="space-y-6 divide-y">{fees?.map((f) => <div key={`${f.id}${f.updated_at}`} className="space-y-2 pb-4"><FeeForm f={f} t={t} /><ActionForm action={deleteConfig} confirm={t("staff.delete_confirm")}><input type="hidden" name="id" value={f.id} /><input type="hidden" name="table" value="platform_fees" /><Submit variant="ghost" size="sm">{t("common.delete")}</Submit></ActionForm></div>)}<div><h3 className="mb-3">{t("staff.add_fee")}</h3><FeeForm t={t} /></div></div></Panel></div>;
}
