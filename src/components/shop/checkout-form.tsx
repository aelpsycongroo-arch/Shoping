"use client";
import Link from "next/link";
import { useState } from "react";
import { placeOrder } from "@/app/actions/orders";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Check, Field, Select, Textarea } from "@/components/ui/input";
import { mnt } from "@/lib/format";
import { useT } from "@/lib/i18n/client";

export function CheckoutForm({ itemIds, rateId, payable, addresses }: { itemIds: string[]; rateId: string; payable: number; addresses: { id: string; label: string }[] }) {
  const t = useT();
  // One key per rendered checkout: double clicks and retries reach the same order.
  const [key] = useState(() => crypto.randomUUID());
  return (
    <ActionForm action={placeOrder} className="space-y-4">
      {itemIds.map((id) => <input key={id} type="hidden" name="item[]" value={id} />)}
      <input type="hidden" name="cargo_rate_id" value={rateId} /><input type="hidden" name="payable" value={payable} /><input type="hidden" name="key" value={key} suppressHydrationWarning />
      <Field label={t("checkout.address")}><Select name="address_id">{addresses.map((a) => <option key={a.id} value={a.id}>{a.label}</option>)}</Select></Field>
      <Link href="/account/addresses?next=/checkout" className="inline-block text-sm text-primary hover:underline">{t("address.add")}</Link>
      <Field label={t("checkout.note")}><Textarea name="note" maxLength={1000} className="min-h-16" /></Field>
      <Check name="confirm" required className="items-start [&_input]:mt-0.5" label={t("checkout.confirm", { amount: mnt(payable) })} />
      <Submit size="lg" className="w-full">{t("checkout.place")}</Submit>
      <p className="text-sm text-muted-foreground">{t("checkout.not_bought_yet")}</p>
    </ActionForm>
  );
}
