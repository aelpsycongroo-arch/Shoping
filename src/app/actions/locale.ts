"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { LOCALE_COOKIE, isLocale } from "@/lib/i18n/messages";
import { supabaseServer } from "@/lib/supabase/server";

export async function setLocale(fd: FormData) {
  const locale = fd.get("locale");
  if (!isLocale(locale)) return;
  (await cookies()).set(LOCALE_COOKIE, locale, { maxAge: 31_536_000, sameSite: "lax", path: "/" });
  const user = await getUser();
  if (user) await (await supabaseServer()).from("profiles").update({ locale }).eq("id", user.id);
  revalidatePath("/", "layout");
}
