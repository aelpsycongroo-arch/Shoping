import { notFound } from "next/navigation";
import { TicketThread } from "@/components/ticket-thread";
import { Badge, PageHead } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Ticket({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/account/support/${id}`);
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  const { data } = await db.from("support_tickets").select("*, messages:support_messages(*)").eq("id", id).eq("user_id", user.id).order("created_at", { referencedTable: "support_messages" }).maybeSingle();
  if (!data) notFound();
  return <><PageHead title={data.subject}><Badge>{t(`ticket.${data.status}`)}</Badge></PageHead><TicketThread id={id} messages={data.messages} staff={false} t={t} /></>;
}
