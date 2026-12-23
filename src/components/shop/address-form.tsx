import { saveAddress } from "@/app/actions/account";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Check, Field, Input, Textarea } from "@/components/ui/input";
import type { T } from "@/lib/i18n/messages";

type Address = { id: string; recipient: string; phone: string; city: string; district: string; detail: string; is_default: boolean };
export const AddressForm = ({ t, a, next }: { t: T; a?: Address; next?: string }) => (
  <ActionForm action={saveAddress} reset={!a} className="grid gap-4 sm:grid-cols-2">
    <input type="hidden" name="id" value={a?.id ?? ""} />{next && <input type="hidden" name="next" value={next} />}
    <Field label={t("address.recipient")}><Input name="recipient" autoComplete="name" required maxLength={120} defaultValue={a?.recipient} /></Field>
    <Field label={t("field.phone")} hint={t("field.phone_hint")}><Input name="phone" type="tel" inputMode="tel" autoComplete="tel-national" required defaultValue={a?.phone} /></Field>
    <Field label={t("address.city")}><Input name="city" required maxLength={80} defaultValue={a?.city ?? "Улаанбаатар"} /></Field>
    <Field label={t("address.district")}><Input name="district" required maxLength={80} defaultValue={a?.district} /></Field>
    <Field label={t("address.detail")} className="sm:col-span-2"><Textarea name="detail" required maxLength={400} className="min-h-16" defaultValue={a?.detail} /></Field>
    <Check name="is_default" label={t("address.default")} defaultChecked={a?.is_default} />
    <Submit className="sm:justify-self-end">{t("common.save")}</Submit>
  </ActionForm>
);
