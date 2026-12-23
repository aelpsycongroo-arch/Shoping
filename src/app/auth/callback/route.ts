import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { env } from "@/lib/env";
import { supabaseServer } from "@/lib/supabase/server";
import { safeNext } from "@/lib/utils";

const TYPES = ["signup", "recovery", "email", "email_change", "invite", "magiclink"];

/** Landing point for Google sign-in and for links in emails. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const auth = (await supabaseServer()).auth;
  const code = p.get("code"), hash = p.get("token_hash"), type = p.get("type") ?? "";
  const { error } = code ? await auth.exchangeCodeForSession(code)
    : hash && TYPES.includes(type) ? await auth.verifyOtp({ token_hash: hash, type: type as EmailOtpType })
      : { error: new Error("no code") };
  return NextResponse.redirect(new URL(error ? "/login?sent=link_failed" : type === "recovery" ? "/reset" : safeNext(p.get("next")), env().NEXT_PUBLIC_SITE_URL));
}
