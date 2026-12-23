import Link from "next/link";
import { redirect } from "next/navigation";
import { signUp } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { AuthFrame } from "@/components/shop/auth-frame";
import { GoogleButton } from "@/components/shop/google-button";
import { Field, Input } from "@/components/ui/input";
import { getUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { safeNext } from "@/lib/utils";

export async function generateMetadata() { return { title: (await getT())("auth.create") }; }

export default async function Register({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  if (await getUser()) redirect(safeNext(next));
  const t = await getT();
  return (
    <AuthFrame title={t("auth.create")} lead={t("auth.create_lead")}>
      <ActionForm action={signUp} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label={t("field.name")}><Input name="full_name" autoComplete="name" required maxLength={120} /></Field>
        <Field label={t("field.email")}><Input name="email" type="email" autoComplete="email" required /></Field>
        <Field label={t("field.password")} hint={t("auth.password_hint")}><Input name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
        <Submit className="w-full">{t("auth.create")}</Submit>
      </ActionForm>
      <p className="text-sm">{t("auth.have_account")} <Link href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-primary hover:underline">{t("auth.sign_in")}</Link></p>
      <GoogleButton next={next} label={t("auth.google")} />
    </AuthFrame>
  );
}
