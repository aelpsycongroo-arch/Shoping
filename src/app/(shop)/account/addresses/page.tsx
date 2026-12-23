import { deleteAddress } from "@/app/actions/account";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { AddressForm } from "@/components/shop/address-form";
import { Badge, PageHead, Panel } from "@/components/ui/misc";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

export default async function Addresses({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  await requireUser("/account/addresses");
  const [t, db, { next }] = await Promise.all([getT(), supabaseServer(), searchParams]);
  const { data } = await db.from("user_addresses").select("*").order("is_default", { ascending: false }).order("created_at");
  return <div className="space-y-5"><PageHead title={t("account.addresses")} />
    {data?.map((a) => <Panel key={a.id}><div className="flex flex-wrap items-start justify-between gap-3"><p>{a.recipient}, <span className="num">{a.phone}</span> {a.is_default && <Badge tone="info">{t("address.is_default")}</Badge>}<br /><span className="text-muted-foreground">{a.city}, {a.district}, {a.detail}</span></p>
      <ActionForm action={deleteAddress} confirm={t("address.delete_confirm")}><input type="hidden" name="id" value={a.id} /><Submit variant="ghost" size="sm">{t("common.delete")}</Submit></ActionForm></div>
      <details className="mt-2"><summary className="text-sm text-primary">{t("common.edit")}</summary><div className="mt-4"><AddressForm key={JSON.stringify(a)} a={a} t={t} /></div></details></Panel>)}
    <Panel title={t("address.add")}><AddressForm t={t} next={next} /></Panel></div>;
}
