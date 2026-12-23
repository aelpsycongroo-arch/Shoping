import Link from "next/link";
import { RouteLine } from "@/components/shop/route-line";
import { Badge, Table, type Tone } from "@/components/ui/misc";
import type { Database } from "@/lib/database.types";
import { date, mnt } from "@/lib/format";
import type { T } from "@/lib/i18n/messages";

export type OrderStatus = Database["public"]["Enums"]["order_status"];
const TONE: Partial<Record<OrderStatus, Tone>> = { awaiting_payment: "warning", ready_for_pickup: "success", delivered: "success", cancelled: "danger", refunded: "danger", draft: "neutral" };
export const OrderBadge = ({ status, t }: { status: OrderStatus; t: T }) => <Badge tone={TONE[status] ?? "info"}>{t(`status.${status}`)}</Badge>;

export function OrderTable({ orders, t }: { orders: { id: string; order_number: string; created_at: string; status: OrderStatus; total_estimate_mnt: number; items: { title: string }[] }[]; t: T }) {
  return (
    <Table head={[t("order.number"), t("order.items"), t("order.total"), t("order.status")]}>
      {orders.map((o) => (
        <tr key={o.id}><td className="whitespace-nowrap"><Link href={`/account/orders/${o.id}`} className="font-medium text-primary hover:underline">{o.order_number}</Link><span className="num block text-muted-foreground">{date(o.created_at)}</span></td>
          <td><span className="line-clamp-2 min-w-36">{o.items[0]?.title}</span>{o.items.length > 1 && <span className="text-muted-foreground">{t("order.more", { n: o.items.length - 1 })}</span>}</td>
          <td className="num whitespace-nowrap">{mnt(o.total_estimate_mnt)}</td><td><OrderBadge status={o.status} t={t} /></td></tr>
      ))}
    </Table>
  );
}

/** Fifteen statuses told as six stops, so a customer can see at a glance where the parcel is. */
const STOPS: { key: "paid" | "bought" | "warehouse" | "transit" | "ub" | "delivered"; done: OrderStatus[]; now: OrderStatus[] }[] = [
  { key: "paid", now: ["draft", "awaiting_payment"], done: ["payment_received"] }, { key: "bought", now: ["payment_received", "awaiting_purchasing", "purchasing"], done: ["purchased"] },
  { key: "warehouse", now: ["purchased", "seller_preparing", "shipped_to_china_warehouse"], done: ["arrived_china_warehouse"] }, { key: "transit", now: ["arrived_china_warehouse", "in_international_transit"], done: ["arrived_mongolia"] },
  { key: "ub", now: ["arrived_mongolia"], done: ["ready_for_pickup"] }, { key: "delivered", now: ["ready_for_pickup"], done: ["delivered"] },
];
export function OrderRoute({ status, history, t }: { status: OrderStatus; history: { to_status: OrderStatus; created_at: string }[]; t: T }) {
  const at = STOPS.findIndex((s) => s.now.includes(status));
  const reached = (s: (typeof STOPS)[number]) => history.findLast((h) => s.done.includes(h.to_status))?.created_at;
  return <RouteLine stops={STOPS.map((s, i) => { const state = status === "delivered" || i < at ? "done" as const : i === at ? "current" as const : "todo" as const;
    return { label: t(`stop.${s.key}`), detail: state === "done" ? date(reached(s) ?? null) : state === "current" ? t(`status.${status}`) : null, state }; })} />;
}
