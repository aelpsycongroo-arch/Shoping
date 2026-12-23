import { saveMarketplace } from "@/app/actions/staff";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Check } from "@/components/ui/input";
import { Badge, Note, PageHead, Panel, Rows } from "@/components/ui/misc";
import { aiConfigured } from "@/lib/ai/provider";
import { requireRole } from "@/lib/auth";
import { getMarketplaces } from "@/lib/catalogue";
import { getT } from "@/lib/i18n/server";
import { adapterFor } from "@/lib/marketplace/registry";
import type { Marketplace } from "@/lib/marketplace/types";
import { qpayConfigured } from "@/lib/payments/qpay";
import { canAutoPurchase } from "@/lib/purchasing/service";

export default async function Integrations() {
  await requireRole("admin", "/admin/marketplaces");
  const [t, markets] = await Promise.all([getT(), getMarketplaces()]);
  const yes = (b: boolean) => <Badge tone={b ? "success" : "neutral"}>{t(b ? "staff.yes" : "staff.no")}</Badge>;
  return <div className="space-y-5"><PageHead title={t("staff.integrations")} sub={t("staff.integrations_sub")} />
    <div className="grid gap-5 md:grid-cols-2">{markets.map((m) => { const a = adapterFor(m.id as Marketplace); return <Panel key={m.id} title={m.name} action={<Badge tone={a.provider === "none" ? "warning" : "success"}>{a.provider === "none" ? t("staff.not_connected") : a.provider}</Badge>}>
      <Rows rows={[{ k: t("nav.search"), v: yes(a.capabilities.search) }, { k: t("staff.product_details"), v: yes(a.capabilities.product) }, { k: t("reviews.title"), v: yes(a.capabilities.reviews) }, { k: t("composer.photo"), v: yes(a.capabilities.imageSearch) }, { k: t("staff.auto_buy"), v: yes(canAutoPurchase(m.id)) }]} />
      <ActionForm key={`${m.is_enabled}${m.trust_provider_price}`} action={saveMarketplace} className="mt-3 space-y-1 border-t pt-3"><input type="hidden" name="id" value={m.id} /><Check name="is_enabled" defaultChecked={m.is_enabled} label={t("staff.market_enabled")} /><Check name="trust_provider_price" defaultChecked={m.trust_provider_price} label={t("staff.trust_price")} /><Submit variant="outline" className="mt-2">{t("common.save")}</Submit></ActionForm></Panel>; })}</div>
    <Panel title={t("staff.other_services")}><Rows rows={[{ k: "QPay", v: yes(qpayConfigured()) }, { k: "Claude API", v: yes(aiConfigured()) }]} /></Panel><Note>{t("staff.keys_note")}</Note></div>;
}
