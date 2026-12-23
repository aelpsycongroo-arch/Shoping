import { requestReset } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { AuthFrame } from "@/components/shop/auth-frame";
import { Field, Input } from "@/components/ui/input";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() { return { title: (await getT())("auth.forgot") }; }
export default async function Forgot() {
  const t = await getT();
  return <AuthFrame title={t("auth.forgot")} lead={t("auth.forgot_lead")}><ActionForm action={requestReset} className="space-y-4"><Field label={t("field.email")}><Input name="email" type="email" autoComplete="email" required /></Field><Submit className="w-full">{t("auth.send_link")}</Submit></ActionForm></AuthFrame>;
}
