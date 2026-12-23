import { saveProfile } from "@/app/actions/account";
import { changePassword } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Field, Input, Select } from "@/components/ui/input";
import { Note, PageHead, Panel } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { getCargo } from "@/lib/catalogue";
import type { Key } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Settings({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  const user = await requireUser("/account/settings");
  const [t, db, cargo, sp] = await Promise.all([getT(), supabaseServer(), getCargo(), searchParams]);
  const { data: p } = await db.from("profiles").select("*").eq("id", user.id).single();
  return <div className="space-y-5"><PageHead title={t("account.settings")} />{sp.saved === "password" && <Note tone="success">{t("auth.password_changed")}</Note>}
    <Panel title={t("settings.profile")}><ActionForm action={saveProfile} className="grid gap-4 sm:grid-cols-2">
      <Field label={t("field.name")}><Input name="full_name" autoComplete="name" required maxLength={120} defaultValue={p?.full_name ?? ""} /></Field>
      <Field label={t("field.phone")} hint={t("field.phone_hint")}><Input name="phone" type="tel" autoComplete="tel-national" defaultValue={p?.phone ?? ""} /></Field>
      <Field label={t("settings.cargo")} hint={t("settings.cargo_hint")} className="sm:col-span-2"><Select name="preferred_cargo_rate_id" defaultValue={p?.preferred_cargo_rate_id ?? ""}><option value="">{t("settings.no_cargo")}</option>{cargo.flatMap((c) => c.rates.map((r) => <option key={r.id} value={r.id}>{c.name}, {t(`method.${r.method}` as Key)}</option>))}</Select></Field>
      <Submit className="justify-self-start">{t("common.save")}</Submit></ActionForm></Panel>
    <Panel title={t("auth.new_password")}><ActionForm action={changePassword} className="max-w-sm space-y-4"><Field label={t("auth.new_password")} hint={t("auth.password_hint")}><Input name="password" type="password" autoComplete="new-password" minLength={8} required /></Field><Submit>{t("auth.change_password")}</Submit></ActionForm></Panel></div>;
}
