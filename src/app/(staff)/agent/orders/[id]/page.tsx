import { notFound } from "next/navigation";
import { claimOrder } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { OrderBadge } from "@/components/shop/order";
import { loadOrder, OrderWork } from "@/components/staff/order-work";
import { PageHead } from "@/components/ui/misc";
import { getRoles, requireRole } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";

export default async function AgentOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRole("agent", `/agent/orders/${id}`);
  const [t, roles, o] = await Promise.all([getT(), getRoles(), loadOrder(id)]);
  if (!o) notFound();
  return <><PageHead title={o.order_number}><div className="flex items-center gap-3"><OrderBadge status={o.status} t={t} />{o.status === "awaiting_purchasing" && <ActionForm action={claimOrder}><input type="hidden" name="order_id" value={o.id} /><Submit size="sm">{t("staff.claim")}</Submit></ActionForm>}</div></PageHead><OrderWork o={o} userId={user.id} admin={roles.admin} t={t} /></>;
}
