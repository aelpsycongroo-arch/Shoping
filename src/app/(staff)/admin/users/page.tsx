import { setRole } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Pager } from "@/components/pager";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHead, Table } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import { unwrap } from "@/lib/errors";
import { date } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

const SIZE = 50;
export default async function Users({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireRole("admin", "/admin/users");
  const sp = await searchParams, page = Math.max(1, Number(sp.page) || 1);
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  const users = unwrap(await db.rpc("admin_list_users", { p_search: sp.q, p_limit: SIZE + 1, p_offset: (page - 1) * SIZE }));
  return <><PageHead title={t("staff.users")} sub={t("staff.users_sub")} /><form className="mb-4 flex max-w-md gap-2"><Input name="q" defaultValue={sp.q} aria-label={t("staff.search_users")} placeholder={t("staff.search_users")} /><Button type="submit" variant="outline">{t("composer.submit_search")}</Button></form>
    <Table head={[t("staff.user"), t("field.phone"), t("staff.joined"), t("staff.orders"), t("staff.roles")]}>{users.slice(0, SIZE).map((u) => <tr key={u.id}><td><span className="font-medium">{u.full_name || "–"}</span><span className="block text-muted-foreground">{u.email}</span></td><td className="num">{u.phone ?? "–"}</td><td className="num whitespace-nowrap">{date(u.created_at)}</td><td className="num">{u.orders}</td>
      <td><div className="flex flex-wrap gap-2">{([["admin", u.is_admin], ["support", u.is_support], ["agent", u.is_agent]] as const).map(([role, has]) => <ActionForm key={role} action={setRole} confirm={t(has ? "staff.role_remove" : "staff.role_add", { role: t(`role.${role}`), name: u.email })}><input type="hidden" name="user_id" value={u.id} /><input type="hidden" name="name" value={u.full_name || u.email} /><input type="hidden" name="role" value={role} /><input type="hidden" name="grant" value={has ? "0" : "1"} /><Submit size="sm" variant={has ? "default" : "outline"} aria-pressed={has}>{t(`role.${role}`)}</Submit></ActionForm>)}</div></td></tr>)}</Table>
    <Pager page={page} pages={users.length > SIZE ? page + 1 : page} params={{ q: sp.q }} t={t} /></>;
}
