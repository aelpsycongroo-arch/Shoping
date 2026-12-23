import Link from "next/link";
import { Tabs } from "@/components/staff/tabs";
import { Empty, PageHead, Table } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import { date } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

const S = ["open", "answered", "closed"] as const;
export default async function SupportDesk({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireRole("support", "/admin/support");
  const sp = await searchParams, status = S.find((s) => s === sp.status) ?? "open";
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  const { data } = await db.from("support_tickets").select("*, order:orders(order_number)").eq("status", status).order("updated_at", { ascending: status === "open" }).limit(100);
  return <><PageHead title={t("nav.support_desk")} /><Tabs current={status} items={S.map((s) => ({ id: s, label: t(`ticket.${s}`), href: `?status=${s}` }))} />{!data?.length ? <Empty title={t("staff.none_here")} /> : <Table head={[t("support.subject"), t("order.number"), t("history.date")]}>{data.map((x) => <tr key={x.id}><td><Link href={`/admin/support/${x.id}`} className="font-medium text-primary hover:underline">{x.subject}</Link></td><td>{x.order?.order_number ?? "–"}</td><td className="num">{date(x.updated_at, true)}</td></tr>)}</Table>}</>;
}
