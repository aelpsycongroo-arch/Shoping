import Link from "next/link";
import { Empty, PageHead, Table } from "@/components/ui/misc";
import { MARKET_NAMES } from "@/components/shop/product";
import { requireUser } from "@/lib/auth";
import { cny, date } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

/** Lists only items with a purchase confirmation on record. */
export default async function History() {
  const user = await requireUser("/account/history");
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  const { data } = await db.from("order_items").select("id, title, variant_name, quantity, unit_price_cny, purchased_at, marketplace_id, product_id, order:orders!inner(id, order_number, user_id)").eq("order.user_id", user.id).not("purchased_at", "is", null).order("purchased_at", { ascending: false }).limit(200);
  return <><PageHead title={t("account.history")} sub={t("history.sub")} />{!data?.length ? <Empty title={t("history.none")} /> : <Table head={[t("history.date"), t("history.product"), t("product.marketplace"), t("product.original_price"), t("order.number")]}>{data.map((i) => (
    <tr key={i.id}><td className="num whitespace-nowrap">{date(i.purchased_at)}</td><td className="min-w-48">{i.product_id ? <Link href={`/p/${i.product_id}`} className="hover:underline">{i.title}</Link> : i.title}{i.variant_name && <span className="block text-muted-foreground">{i.variant_name}</span>}</td><td>{MARKET_NAMES[i.marketplace_id]}</td><td className="num whitespace-nowrap">{cny(i.unit_price_cny)} × {i.quantity}</td><td><Link href={`/account/orders/${i.order.id}`} className="text-primary hover:underline">{i.order.order_number}</Link></td></tr>))}</Table>}</>;
}
