import Link from "next/link";
import { OrderTable } from "@/components/shop/order";
import { Pager } from "@/components/pager";
import { Button } from "@/components/ui/button";
import { Empty, PageHead } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

const SIZE = 20;
export default async function Orders({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const user = await requireUser("/account/orders");
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [t, db] = await Promise.all([getT(), supabaseServer()]);
  const { data, count } = await db.from("orders").select("id, order_number, created_at, status, total_estimate_mnt, items:order_items(title)", { count: "exact" }).eq("user_id", user.id).order("created_at", { ascending: false }).range((page - 1) * SIZE, page * SIZE - 1);
  return <><PageHead title={t("account.orders")} />{data?.length ? <><OrderTable orders={data} t={t} /><Pager page={page} pages={Math.ceil((count ?? 0) / SIZE)} params={{}} t={t} /></> : <Empty title={t("order.none")}><Button asChild><Link href="/assistant">{t("order.none_cta")}</Link></Button></Empty>}</>;
}
