import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { OrderTable } from "@/components/shop/order";
import { Button } from "@/components/ui/button";
import { Empty, Note, PageHead, Rows } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Overview() {
  const user = await requireUser("/account");
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  const count = { count: "exact", head: true } as const;
  const [profile, orders, unpaid, pickup, quoted, answered] = await Promise.all([
    db.from("profiles").select("full_name, phone").eq("id", user.id).single(),
    db.from("orders").select("id, order_number, created_at, status, total_estimate_mnt, items:order_items(title)").eq("user_id", user.id).order("created_at", { ascending: false }).limit(5),
    db.from("orders").select("id", count).eq("user_id", user.id).eq("status", "awaiting_payment"),
    db.from("orders").select("id", count).eq("user_id", user.id).eq("status", "ready_for_pickup"),
    db.from("sourcing_requests").select("id", count).eq("user_id", user.id).eq("status", "open"),
    db.from("support_tickets").select("id", count).eq("user_id", user.id).eq("status", "answered"),
  ]);
  const todo = [[unpaid.count, "account.todo_unpaid", "/account/orders"], [pickup.count, "account.todo_pickup", "/account/tracking"], [quoted.count, "account.todo_requests", "/account/requests"], [answered.count, "account.todo_support", "/account/support"]] as const;
  return (
    <div className="space-y-8">
      <PageHead title={profile.data?.full_name || t("account.overview")} sub={user.email}><form action={signOut} className="lg:hidden"><Button type="submit" variant="outline" size="sm">{t("auth.sign_out")}</Button></form></PageHead>
      {!profile.data?.phone && <Note tone="info">{t("account.add_phone")} <Link href="/account/settings" className="font-medium underline">{t("account.settings")}</Link></Note>}
      <Rows className="border-y text-base" rows={todo.map(([n, key, href]) => ({ k: <Link href={href} className="hover:text-foreground hover:underline">{t(key)}</Link>, v: <span className={n ? "font-semibold" : "text-muted-foreground"}>{n ?? 0}</span> }))} />
      <section><h2 className="mb-3">{t("account.recent_orders")}</h2>{orders.data?.length ? <OrderTable orders={orders.data} t={t} /> : <Empty title={t("order.none")}><Button asChild><Link href="/assistant">{t("order.none_cta")}</Link></Button></Empty>}</section>
    </div>
  );
}
