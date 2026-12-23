import { bulkOrders } from "@/app/actions/staff";
import Link from "next/link";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Pager } from "@/components/pager";
import { OrderBadge } from "@/components/shop/order";
import { MARKET_NAMES } from "@/components/shop/product";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { Badge, Empty, Note, PageHead, Table } from "@/components/ui/misc";
import { requireRole } from "@/lib/auth";
import { getMarketplaces } from "@/lib/catalogue";
import { cny, date, mnt } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { isMarketplace } from "@/lib/marketplace/types";
import { BULK_STEPS, STATUSES } from "@/lib/order-status";
import { supabaseServer } from "@/lib/supabase/server";

const SIZE = 50;
const SORTS = { newest: ["created_at", false], oldest: ["created_at", true], largest: ["total_estimate_mnt", false], waiting: ["updated_at", true] } as const;
const PAY = ["pending", "paid", "refunded", "cancelled"] as const;

export default async function Orders({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireRole("admin", "/admin/orders");
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const status = STATUSES.find((s) => s === sp.status), market = isMarketplace(sp.market) ? sp.market : undefined, payStatus = PAY.find((p) => p === sp.pay);
  const cargoId = /^[0-9a-f-]{36}$/.test(sp.cargo ?? "") ? sp.cargo : undefined;
  const term = (sp.q ?? "").replace(/[,()"%*\\]/g, " ").trim().slice(0, 80);
  const [sort, asc] = SORTS[(sp.sort ?? "newest") as keyof typeof SORTS] ?? SORTS.newest;
  const [t, db, markets] = await Promise.all([getT(), supabaseServer(), getMarketplaces()]);
  const byOrder = /^sh\d/i.test(term);
  let q = db.from("orders").select("id, order_number, created_at, status, total_estimate_mnt, fees_total_mnt, items_total_cny, assigned_agent_id, cargo:cargo_companies(name), delivery:order_delivery_details!inner(recipient, phone), items:order_items!inner(title, marketplace_id, product_url, quantity), confirmations:purchase_confirmations(actual_unit_price_cny, actual_shipping_cny, item:order_items(quantity)), payments!left(status), agent:purchasing_agents(display_name)", { count: "exact" });
  if (status) q = q.eq("status", status);
  if (cargoId) q = q.eq("cargo_company_id", cargoId);
  if (market) q = q.eq("items.marketplace_id", market);
  if (payStatus) q = q.eq("payments.status", payStatus).not("payments", "is", null);
  if (term) q = byOrder ? q.ilike("order_number", `%${term}%`) : q.or(`recipient.ilike.%${term}%,phone.ilike.%${term}%`, { referencedTable: "delivery" });
  const [{ data, count, error }, { data: companies }, { data: agents }] = await Promise.all([q.order(sort, { ascending: asc }).range((page - 1) * SIZE, page * SIZE - 1), db.from("cargo_companies").select("id, name").order("name"), db.from("purchasing_agents").select("user_id, display_name").eq("is_active", true).order("display_name")]);
  const all = <option value="">{t("staff.any")}</option>;
  return <><PageHead title={t("staff.orders")} sub={t("staff.count", { n: count ?? 0 })} />
    <form className="mb-5 grid grid-cols-2 items-end gap-3 text-sm md:grid-cols-4 xl:grid-cols-7">
      <label className="col-span-2 space-y-1"><span>{t("staff.search_orders")}</span><Input name="q" defaultValue={sp.q} /></label>
      <label className="space-y-1"><span>{t("order.status")}</span><Select name="status" defaultValue={status ?? ""}>{all}{STATUSES.slice(1).map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}</Select></label>
      <label className="space-y-1"><span>{t("product.marketplace")}</span><Select name="market" defaultValue={market ?? ""}>{all}{markets.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</Select></label>
      <label className="space-y-1"><span>{t("cargo.company")}</span><Select name="cargo" defaultValue={cargoId ?? ""}>{all}{companies?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></label>
      <label className="space-y-1"><span>{t("staff.payment")}</span><Select name="pay" defaultValue={payStatus ?? ""}>{all}{PAY.map((p) => <option key={p} value={p}>{t(`payment.${p}`)}</option>)}</Select></label>
      <label className="space-y-1"><span>{t("staff.sort")}</span><Select name="sort" defaultValue={sp.sort ?? "newest"}>{Object.keys(SORTS).map((s) => <option key={s} value={s}>{t(`sort.${s as keyof typeof SORTS}`)}</option>)}</Select></label>
      <Button type="submit" className="justify-self-start">{t("staff.filter")}</Button></form>
    {error ? <Note tone="danger">{t("error.unexpected")}</Note> : !data?.length ? <Empty title={t("staff.no_orders")} /> : <ActionForm action={bulkOrders}>
      <div className="mb-3 flex flex-wrap items-center gap-2"><Select name="op" aria-label={t("staff.bulk")} required defaultValue="" className="w-72"><option value="" disabled>{t("staff.bulk")}</option><optgroup label={t("staff.change_status")}>{BULK_STEPS.map((s) => <option key={s} value={`status:${s}`}>{t(`status.${s}`)}</option>)}</optgroup><optgroup label={t("staff.assign")}><option value="assign:">{t("staff.unassign")}</option>{agents?.map((a) => <option key={a.user_id} value={`assign:${a.user_id}`}>{a.display_name}</option>)}</optgroup></Select><Submit variant="outline">{t("staff.apply")}</Submit></div>
      <Table head={["", t("order.number"), t("staff.customer"), t("order.items"), t("cargo.company"), t("staff.bought_for"), t("staff.payment"), t("staff.fee"), t("order.total"), t("order.status")]}>{data.map((o) => { const paid = o.payments.some((p) => p.status === "paid") ? "paid" : o.payments[0]?.status; const cost = o.confirmations.reduce((s, c) => s + c.actual_unit_price_cny * (c.item?.quantity ?? 1) + c.actual_shipping_cny, 0); return (
        <tr key={o.id}><td><input type="checkbox" name="id[]" value={o.id} aria-label={t("saved.select", { name: o.order_number })} className="size-5 accent-primary" /></td>
          <td className="whitespace-nowrap"><Link href={`/admin/orders/${o.id}`} className="font-medium text-primary hover:underline">{o.order_number}</Link><span className="num block text-muted-foreground">{date(o.created_at, true)}</span></td>
          <td>{o.delivery?.recipient}<span className="num block text-muted-foreground">{o.delivery?.phone}</span></td>
          <td className="min-w-52">{o.items.map((i, n) => <a key={n} href={i.product_url} target="_blank" rel="noopener noreferrer" className="line-clamp-1 hover:underline"><span className="text-muted-foreground">{MARKET_NAMES[i.marketplace_id]}</span> {i.title} × {i.quantity}</a>)}</td>
          <td>{o.cargo?.name}</td><td className="num whitespace-nowrap">{o.confirmations.length ? cny(cost) : "–"}<span className="block text-muted-foreground">{t("staff.of_quoted", { price: cny(o.items_total_cny) })}</span></td>
          <td>{paid ? <Badge tone={paid === "paid" ? "success" : "neutral"}>{t(`payment.${paid}`)}</Badge> : "–"}</td><td className="num whitespace-nowrap">{mnt(o.fees_total_mnt)}</td><td className="num whitespace-nowrap">{mnt(o.total_estimate_mnt)}</td>
          <td><OrderBadge status={o.status} t={t} />{o.agent && <span className="block text-muted-foreground">{o.agent.display_name}</span>}</td></tr>); })}</Table></ActionForm>}
    <Pager page={page} pages={Math.ceil((count ?? 0) / SIZE)} params={{ q: sp.q, status, market, cargo: cargoId, pay: payStatus, sort: sp.sort }} t={t} /></>;
}
