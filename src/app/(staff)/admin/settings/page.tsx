import { saveSettings } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Check, Field, Input, Select } from "@/components/ui/input";
import { Note, PageHead, Panel } from "@/components/ui/misc";
import { aiConfigured, type AiSettings } from "@/lib/ai/provider";
import { requireRole } from "@/lib/auth";
import { env } from "@/lib/env";
import { getT } from "@/lib/i18n/server";
import type { BankTransfer } from "@/lib/payments/service";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Settings() {
  await requireRole("admin", "/admin/settings");
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  const { data } = await db.from("admin_settings").select("*");
  const s = Object.fromEntries((data ?? []).map((x) => [x.key, x.value])) as { ai: AiSettings; bank_transfer: BankTransfer; cargo_prepaid: boolean; price_max_age_hours: number };
  const at = data?.map((x) => x.updated_at).join();
  return <div className="space-y-5"><PageHead title={t("staff.settings")} />
    <Panel title={t("staff.ai_settings")}>{!aiConfigured() && <Note tone="warning" className="mb-4">{t("staff.need_ai")}</Note>}<ActionForm key={`ai${at}`} action={saveSettings} className="grid gap-4 sm:grid-cols-2"><input type="hidden" name="group" value="ai" /><Check name="enabled" defaultChecked={s.ai.enabled} label={t("staff.ai_enabled")} className="sm:col-span-2" />
      <Field label={t("staff.ai_model")} hint={t("staff.ai_model_hint", { model: env().AI_MODEL })}><Input name="model" maxLength={80} defaultValue={s.ai.model ?? ""} /></Field><Field label={t("staff.ai_effort")} hint={t("staff.ai_effort_hint")}><Select name="effort" defaultValue={s.ai.effort}>{(["low", "medium", "high"] as const).map((e) => <option key={e} value={e}>{t(`effort.${e}`)}</option>)}</Select></Field>
      <Field label={t("staff.ai_candidates")} hint={t("staff.ai_candidates_hint")}><Input name="max_candidates" type="number" min="2" max="20" required defaultValue={s.ai.max_candidates} /></Field><Field label={t("staff.ai_daily")}><Input name="daily_limit" type="number" min="1" max="1000" required defaultValue={s.ai.daily_limit} /></Field><Submit className="justify-self-start">{t("common.save")}</Submit></ActionForm></Panel>
    <Panel title={t("staff.order_settings")}><ActionForm key={`o${at}`} action={saveSettings} className="space-y-4"><input type="hidden" name="group" value="orders" /><Field label={t("staff.price_age")} hint={t("staff.price_age_hint")} className="max-w-sm"><Input name="price_max_age_hours" type="number" min="1" max="8760" required defaultValue={s.price_max_age_hours} /></Field><Check name="cargo_prepaid" defaultChecked={s.cargo_prepaid} label={t("staff.cargo_prepaid")} /><Submit>{t("common.save")}</Submit></ActionForm></Panel>
    <Panel title={t("pay.bank")}><ActionForm key={`b${at}`} action={saveSettings} className="grid gap-4 sm:grid-cols-3"><input type="hidden" name="group" value="bank" /><Check name="enabled" defaultChecked={s.bank_transfer.enabled} label={t("staff.bank_enabled")} className="sm:col-span-3" /><Field label={t("pay.bank_name")}><Input name="bank" maxLength={120} defaultValue={s.bank_transfer.bank} /></Field><Field label={t("pay.account")}><Input name="account_number" maxLength={60} defaultValue={s.bank_transfer.account_number} /></Field><Field label={t("pay.account_name")}><Input name="account_name" maxLength={120} defaultValue={s.bank_transfer.account_name} /></Field><Submit className="justify-self-start">{t("common.save")}</Submit></ActionForm></Panel></div>;
}
