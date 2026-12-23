import Link from "next/link";
import { openTicket } from "@/app/actions/account";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { Badge, PageHead, Panel } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { date } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Support({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const user = await requireUser("/account/support");
  const [t, db, sp] = await Promise.all([getT(), supabaseServer(), searchParams]);
  const [{ data: tickets }, { data: orders }] = await Promise.all([db.from("support_tickets").select("id, subject, status, updated_at").eq("user_id", user.id).order("updated_at", { ascending: false }).limit(50), db.from("orders").select("id, order_number").eq("user_id", user.id).order("created_at", { ascending: false }).limit(30)]);
  return <div className="space-y-6"><PageHead title={t("nav.support")} sub={t("support.sub")} />
    {tickets && tickets.length > 0 && <ul className="divide-y rounded-lg border bg-card">{tickets.map((x) => <li key={x.id}><Link href={`/account/support/${x.id}`} className="flex items-center justify-between gap-4 p-4 hover:bg-muted"><span className="font-medium">{x.subject}<span className="num block text-sm font-normal text-muted-foreground">{date(x.updated_at, true)}</span></span><Badge tone={x.status === "answered" ? "success" : "neutral"}>{t(`ticket.${x.status}`)}</Badge></Link></li>)}</ul>}
    <Panel title={t("support.new")}><ActionForm action={openTicket} className="space-y-4"><Field label={t("support.subject")}><Input name="subject" required minLength={2} maxLength={200} /></Field>
      <Field label={t("support.order")}><Select name="order_id" defaultValue={sp.order ?? ""}><option value="">{t("support.no_order")}</option>{orders?.map((o) => <option key={o.id} value={o.id}>{o.order_number}</option>)}</Select></Field>
      <Field label={t("support.message")}><Textarea name="body" required maxLength={4000} /></Field><Submit>{t("support.send")}</Submit></ActionForm></Panel></div>;
}
