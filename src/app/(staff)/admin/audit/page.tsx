import { Pager } from "@/components/pager";
import { Empty, PageHead, Table } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import { date } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

const SIZE = 50;
const changed = (b: unknown, a: unknown) => { const x = (b ?? {}) as Record<string, unknown>, y = (a ?? {}) as Record<string, unknown>; return [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => k !== "updated_at" && JSON.stringify(x[k]) !== JSON.stringify(y[k])).map((k) => `${k}: ${b ? `${JSON.stringify(x[k])} → ` : ""}${JSON.stringify(y[k])}`).join("\n"); };
export default async function Audit({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireRole("admin", "/admin/audit");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  const { data, count } = await db.from("audit_logs").select("*", { count: "exact" }).order("id", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  const ids = [...new Set((data ?? []).flatMap((x) => x.actor_id ?? []))];
  const { data: people } = ids.length ? await db.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const names = new Map((people ?? []).map((p) => [p.id, p.full_name]));
  return <><PageHead title={t("staff.audit")} />{!data?.length ? <Empty title={t("staff.none_here")} /> : <Table head={[t("history.date"), t("staff.user"), t("staff.action"), t("staff.changes")]}>{data.map((x) => <tr key={x.id}><td className="num whitespace-nowrap">{date(x.created_at, true)}</td><td>{x.actor_id ? names.get(x.actor_id) || x.actor_id.slice(0, 8) : t("staff.system")}</td><td>{x.action} <span className="text-muted-foreground">{x.entity}</span></td><td><details><summary className="text-primary">{t("staff.view")}</summary><pre className="mt-2 max-w-xl text-xs break-all whitespace-pre-wrap">{changed(x.before, x.after)}</pre></details></td></tr>)}</Table>}<Pager page={page} pages={Math.ceil((count ?? 0) / SIZE)} params={{}} t={t} /></>;
}
