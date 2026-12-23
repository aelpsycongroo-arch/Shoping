import Link from "next/link";
import { Note, PageHead, Rows } from "@/components/ui/misc";
import { aiConfigured } from "@/lib/ai/provider";
import { requireRole } from "@/lib/auth";
import { getCargo, getPricing } from "@/lib/catalogue";
import { unwrap } from "@/lib/errors";
import { mnt } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import { STATUSES } from "@/lib/order-status";
import { paymentMethods } from "@/lib/payments/service";
import { supabaseServer } from "@/lib/supabase/server";

type Overview = { orders_by_status: Record<string, number>; paid_30d_mnt: number; pending_transfers: number; pending_refunds: number; open_requests: number; open_tickets: number; stuck_attempts: number; users: number };
export default async function Admin() {
  await requireRole("admin", "/admin");
  const [t, db, pricing, cargo, methods] = await Promise.all([getT(), supabaseServer(), getPricing(), getCargo(), paymentMethods()]);
  const o = unwrap(await db.rpc("admin_overview")) as unknown as Overview;
  const missing = [[!pricing.rate, "staff.need_rate", "/admin/pricing"], [!pricing.fees.length, "staff.need_fee", "/admin/pricing"], [!cargo.some((c) => c.rates.length), "staff.need_cargo", "/admin/cargo"], [!methods.qpay && !methods.bank, "staff.need_payment", "/admin/settings"], [!aiConfigured(), "staff.need_ai", "/admin/settings"]] as const;
  const work = [[o.pending_transfers, "staff.transfers_to_check", "/admin/payments?status=pending"], [o.pending_refunds, "staff.refunds_to_send", "/admin/refunds"], [o.stuck_attempts, "staff.stuck", "/admin/orders?status=purchasing"], [o.open_requests, "staff.open_requests", "/agent/requests"], [o.open_tickets, "staff.open_tickets", "/admin/support"]] as const;
  const link = "hover:text-foreground hover:underline";
  return <div className="space-y-8"><PageHead title={t("account.overview")} />
    {missing.some(([x]) => x) && <Note tone="warning"><p className="font-medium">{t("staff.setup")}</p><ul className="mt-1.5 list-disc space-y-1 pl-5">{missing.filter(([x]) => x).map(([, k, href]) => <li key={k}><Link href={href} className="underline">{t(k)}</Link></li>)}</ul></Note>}
    <div className="grid gap-8 md:grid-cols-2"><section><h2 className="mb-2">{t("staff.needs_action")}</h2><Rows className="border-y" rows={work.map(([n, k, href]) => ({ k: <Link href={href} className={link}>{t(k)}</Link>, v: <span className={n ? "font-semibold" : "text-muted-foreground"}>{n}</span> }))} />
      <h2 className="mt-8 mb-2">{t("staff.totals")}</h2><Rows className="border-y" rows={[{ k: t("staff.paid_30d"), v: mnt(o.paid_30d_mnt) }, { k: <Link href="/admin/users" className={link}>{t("staff.users")}</Link>, v: o.users }]} /></section>
      <section><h2 className="mb-2">{t("staff.orders_by_status")}</h2><Rows className="border-y" rows={STATUSES.filter((s) => s !== "draft").map((s) => ({ k: <Link href={`/admin/orders?status=${s}`} className={link}>{t(`status.${s}`)}</Link>, v: <span className={o.orders_by_status[s] ? "font-semibold" : "text-muted-foreground"}>{o.orders_by_status[s] ?? 0}</span> }))} /></section></div></div>;
}
