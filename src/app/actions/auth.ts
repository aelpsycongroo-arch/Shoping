"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { parseForm, run, type ActionState } from "@/lib/action";
import { actionUser } from "@/lib/auth";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { getLocale } from "@/lib/i18n/server";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { supabaseServer } from "@/lib/supabase/server";
import { safeNext } from "@/lib/utils";

const email = z.string().trim().toLowerCase().pipe(z.email().max(200));
const password = z.string().min(8).max(200);
const callback = (next: string) => `${env().NEXT_PUBLIC_SITE_URL}/auth/callback?next=${encodeURIComponent(next)}`;

/** Supabase only sees our server's address, so per-visitor limits have to live here. */
async function guard(scope: string, address: string) {
  await rateLimit(`${scope}:ip`, await clientIp(), 30, 900);
  await rateLimit(`${scope}:email`, address, 8, 900);
}

function authError(e: { code?: string; status?: number }): AppError {
  const map: Record<string, string> = {
    invalid_credentials: "bad_credentials", email_not_confirmed: "email_not_confirmed", weak_password: "weak_password",
    same_password: "same_password", over_email_send_rate_limit: "rate_limited", over_request_rate_limit: "rate_limited", user_already_exists: "account_exists",
  };
  return new AppError(map[e.code ?? ""] ?? "auth_failed", { cause: e });
}

export async function signIn(_: ActionState, fd: FormData) {
  return run("signIn", async () => {
    const v = parseForm(z.object({ email, password: z.string().min(1).max(200), next: z.string().optional() }), fd);
    await guard("sign_in", v.email);
    const { error } = await (await supabaseServer()).auth.signInWithPassword(v);
    if (error) throw authError(error);
    revalidatePath("/", "layout");
    redirect(safeNext(v.next));
  });
}

export async function signUp(_: ActionState, fd: FormData) {
  return run("signUp", async () => {
    const v = parseForm(z.object({ email, password: z.string(), full_name: z.string().trim().min(1).max(120), next: z.string().optional() }), fd);
    if (!password.safeParse(v.password).success) throw new AppError("weak_password");
    await guard("sign_up", v.email);
    const { data, error } = await (await supabaseServer()).auth.signUp({
      email: v.email, password: v.password, options: { emailRedirectTo: callback(safeNext(v.next)), data: { full_name: v.full_name, locale: await getLocale() } },
    });
    if (error) throw authError(error);
    revalidatePath("/", "layout");
    // Same answer whether or not the address was already registered.
    redirect(data.session ? safeNext(v.next) : "/login?sent=confirm");
  });
}

export async function signInWithGoogle(_: ActionState, fd: FormData) {
  return run("google", async () => {
    const next = safeNext(String(fd.get("next") ?? ""));
    const { data, error } = await (await supabaseServer()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: callback(next) } });
    if (error || !data.url) throw authError(error ?? {});
    redirect(data.url);
  });
}

export async function requestReset(_: ActionState, fd: FormData) {
  return run("requestReset", async () => {
    const v = parseForm(z.object({ email }), fd);
    await guard("reset", v.email);
    const { error } = await (await supabaseServer()).auth.resetPasswordForEmail(v.email, { redirectTo: callback("/reset") });
    if (error?.status && error.status >= 500) throw authError(error);
    redirect("/login?sent=reset");
  });
}

export async function changePassword(_: ActionState, fd: FormData) {
  return run("changePassword", async () => {
    const user = await actionUser();
    const v = parseForm(z.object({ password: z.string() }), fd);
    if (!password.safeParse(v.password).success) throw new AppError("weak_password");
    await rateLimit("password", user.id, 10, 3600);
    const { error } = await (await supabaseServer()).auth.updateUser({ password: v.password });
    if (error) throw authError(error);
    redirect("/account/settings?saved=password");
  });
}

export async function signOut() {
  await (await supabaseServer()).auth.signOut({ scope: "local" });
  revalidatePath("/", "layout");
  redirect("/");
}
