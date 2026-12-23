import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { AppError } from "@/lib/errors";
import { supabaseServer } from "@/lib/supabase/server";

export type Roles = { admin: boolean; support: boolean; agent: boolean };

export const getUser = cache(async () => {
  const { data } = await (await supabaseServer()).auth.getClaims();
  return data?.claims ? { id: data.claims.sub, email: (data.claims.email as string | undefined) ?? "" } : null;
});

export const getRoles = cache(async (): Promise<Roles> => {
  if (!(await getUser())) return { admin: false, support: false, agent: false };
  const { data } = await (await supabaseServer()).rpc("my_roles");
  return (data as Roles | null) ?? { admin: false, support: false, agent: false };
});

/** For pages: sends visitors to sign in. */
export async function requireUser(next: string) {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** For staff pages: anyone else sees a 404 rather than confirmation the page exists. */
export async function requireRole(role: keyof Roles, next: string) {
  const user = await requireUser(next);
  if (!(await getRoles())[role]) notFound();
  return user;
}

/** For server actions and route handlers. */
export async function actionUser() {
  const user = await getUser();
  if (!user) throw new AppError("sign_in_required");
  return user;
}
