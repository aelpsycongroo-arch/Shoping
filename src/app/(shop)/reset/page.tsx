import { changePassword } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { AuthFrame } from "@/components/shop/auth-frame";
import { Field, Input } from "@/components/ui/input";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() { return { title: (await getT())("auth.new_password") }; }
export default async function Reset() {
  await requireUser("/reset");
  const t = await getT();
  return <AuthFrame title={t("auth.new_password")}><ActionForm action={changePassword} className="space-y-4"><Field label={t("auth.new_password")} hint={t("auth.password_hint")}><Input name="password" type="password" autoComplete="new-password" minLength={8} required /></Field><Submit className="w-full">{t("common.save")}</Submit></ActionForm></AuthFrame>;
}
