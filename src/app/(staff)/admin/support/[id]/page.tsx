import Link from "next/link";
import { notFound } from "next/navigation";
import { TicketThread } from "@/components/ticket-thread";
import { PageHead, Panel, Rows } from "@/components/ui/misc";
import { getRoles, requireRole } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function StaffTicket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireRole("support", `/admin/support/${id}`);
  const [t, db, roles] = await Promise.all([getT(), supabaseServer(), getRoles()]);
  const { data: x } = await db.from("support_tickets").select("*, order:orders(id, order_number, status), messages:support_messages(*)").eq("id", id).order("created_at", { referencedTable: "support_messages" }).maybeSingle();
  if (!x) notFound();
  const { data: p } = await db.from("profiles").select("full_name, phone").eq("id", x.user_id).maybeSingle();
  return <><PageHead title={x.subject} /><div className="grid gap-5 xl:grid-cols-[1fr_20rem]"><TicketThread id={id} messages={x.messages} staff t={t} /><Panel title={t("staff.customer")} className="self-start"><Rows rows={[{ k: t("field.name"), v: p?.full_name ?? "–" }, { k: t("field.phone"), v: p?.phone ?? "–" }, x.order && { k: t("order.number"), v: roles.admin ? <Link href={`/admin/orders/${x.order.id}`} className="text-primary hover:underline">{x.order.order_number}</Link> : x.order.order_number }, x.order && { k: t("order.status"), v: t(`status.${x.order.status}`) }]} /></Panel></div></>;
}
