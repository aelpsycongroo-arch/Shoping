import { Pager } from "@/components/pager";
import { PaymentCard } from "@/components/staff/payment-card";
import { Tabs } from "@/components/staff/tabs";
import { Empty, PageHead } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

const S = ["pending", "paid", "refunded", "cancelled"] as const, SIZE = 24;
export default async function Payments({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await requireRole("admin", "/admin/payments");
  const sp = await searchParams, status = S.find((s) => s === sp.status) ?? "pending", page = Math.max(1, Number(sp.page) || 1);
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  const { data, count } = await db.from("payments").select("*, refunds(*), order:orders(order_number)", { count: "exact" }).eq("status", status).order("created_at", { ascending: status === "pending" }).range((page - 1) * SIZE, page * SIZE - 1);
  return <><PageHead title={t("staff.payments")} /><Tabs current={status} items={S.map((s) => ({ id: s, label: t(`payment.${s}`), href: `?status=${s}` }))} />{!data?.length ? <Empty title={t("staff.none_here")} /> : <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">{data.map((p) => <PaymentCard key={p.id} p={p} t={t} />)}</div>}<Pager page={page} pages={Math.ceil((count ?? 0) / SIZE)} params={{ status }} t={t} /></>;
}
