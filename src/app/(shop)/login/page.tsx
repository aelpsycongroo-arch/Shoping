import Link from "next/link";
import { redirect } from "next/navigation";
import { signIn } from "@/app/actions/auth";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { AuthFrame } from "@/components/shop/auth-frame";
import { GoogleButton } from "@/components/shop/google-button";
import { Field, Input } from "@/components/ui/input";
import { Note } from "@/components/ui/misc";
import { getUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { safeNext } from "@/lib/utils";

export async function generateMetadata() { return { title: (await getT())("auth.sign_in") }; }

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; sent?: string }> }) {
  const { next, sent } = await searchParams;
  if (await getUser()) redirect(safeNext(next));
  const t = await getT();
  const q = next ? `?next=${encodeURIComponent(next)}` : "";
  return (
    <AuthFrame title={t("auth.sign_in")}>
      {sent === "confirm" && <Note tone="info">{t("auth.sent_confirm")}</Note>}{sent === "reset" && <Note tone="info">{t("auth.sent_reset")}</Note>}{sent === "link_failed" && <Note tone="danger">{t("auth.link_failed")}</Note>}
      <ActionForm action={signIn} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label={t("field.email")}><Input name="email" type="email" autoComplete="email" required /></Field>
        <Field label={t("field.password")}><Input name="password" type="password" autoComplete="current-password" required /></Field>
        <Submit className="w-full">{t("auth.sign_in")}</Submit>
      </ActionForm>
      <p className="flex flex-wrap justify-between gap-3 text-sm"><Link href={`/register${q}`} className="text-primary hover:underline">{t("auth.create")}</Link><Link href="/forgot" className="text-primary hover:underline">{t("auth.forgot")}</Link></p>
      <GoogleButton next={next} label={t("auth.google")} />
    </AuthFrame>
  );
}
