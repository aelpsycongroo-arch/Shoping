import { replyTicket } from "@/app/actions/account";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Check, Field, Textarea } from "@/components/ui/input";
import { date } from "@/lib/format";
import type { T } from "@/lib/i18n/messages";
import { cn } from "@/lib/utils";

export function TicketThread({ id, messages, staff, t }: { id: string; messages: { id: string; is_staff: boolean; body: string; created_at: string }[]; staff: boolean; t: T }) {
  return <div className="space-y-5"><ol className="space-y-3">{messages.map((m) => <li key={m.id} className={cn("max-w-prose rounded-lg px-4 py-3", m.is_staff === staff ? "ml-auto bg-accent" : "mr-auto border bg-card")}><p className="mb-1 text-xs text-muted-foreground">{t(m.is_staff ? "support.staff" : "support.customer")}, <span className="num">{date(m.created_at, true)}</span></p><p className="break-words whitespace-pre-wrap">{m.body}</p></li>)}</ol>
    <ActionForm action={replyTicket} reset className="space-y-3"><input type="hidden" name="ticket_id" value={id} /><Field label={t("support.reply")}><Textarea name="body" required maxLength={4000} /></Field><div className="flex flex-wrap items-center justify-between gap-3"><Check name="close" label={t("support.close")} /><Submit>{t("support.send")}</Submit></div></ActionForm></div>;
}
