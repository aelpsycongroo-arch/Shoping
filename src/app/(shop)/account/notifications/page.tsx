import Link from "next/link";
import { markAllRead } from "@/app/actions/account";
import { Button } from "@/components/ui/button";
import { Empty, PageHead } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { date } from "@/lib/format";
import type { Key } from "@/lib/i18n/messages";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";

type Data = { order_id?: string; order_number?: string; status?: string; product_id?: string; ticket_id?: string; subject?: string };
export default async function Notifications() {
  await requireUser("/account/notifications");
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  const { data } = await db.from("notifications").select("*").order("created_at", { ascending: false }).limit(100);
  const view = (kind: string, d: Data) => kind === "order_status" ? { text: t("notify.order", { n: d.order_number ?? "", status: t(`status.${d.status}` as Key) }), href: `/account/orders/${d.order_id}` }
    : kind === "request_quoted" ? { text: t("notify.quoted"), href: `/p/${d.product_id}` } : kind === "request_declined" ? { text: t("notify.declined"), href: "/account/requests" } : { text: t("notify.reply", { subject: d.subject ?? "" }), href: `/account/support/${d.ticket_id}` };
  return <><PageHead title={t("nav.notifications")}>{data?.some((n) => !n.read_at) && <form action={markAllRead}><Button type="submit" variant="outline" size="sm">{t("notify.read_all")}</Button></form>}</PageHead>{!data?.length ? <Empty title={t("notify.none")} /> : <ul className="divide-y rounded-lg border bg-card">{data.map((n) => { const v = view(n.kind, n.data as Data); return <li key={n.id}><Link href={v.href} className={cn("flex justify-between gap-4 p-4 hover:bg-muted", !n.read_at && "font-semibold")}><span>{v.text}</span><span className="num shrink-0 text-sm font-normal text-muted-foreground">{date(n.created_at, true)}</span></Link></li>; })}</ul>}</>;
}
