"use client";
import { useState } from "react";
import { addToCart } from "@/app/actions/shop";
import { ActionForm, Submit } from "@/components/forms/action-form";
import { Field, Input } from "@/components/ui/input";
import { cny, mnt } from "@/lib/format";
import { useT } from "@/lib/i18n/client";

type Variant = { id: string; name: string; price_cny: number | null; stock: number | null };

export function BuyBox({ productId, variants, min, rate }: { productId: string; variants: Variant[]; min: number; rate: number | null }) {
  const t = useT();
  const [chosen, setChosen] = useState("");
  const v = variants.find((x) => x.id === chosen);
  return (
    <ActionForm action={addToCart} className="space-y-4">
      <input type="hidden" name="product_id" value={productId} />
      {variants.length > 0 && (
        <fieldset><legend className="mb-2 text-sm font-medium">{t("product.variant")}</legend>
          <div className="flex max-h-60 flex-wrap gap-2 overflow-y-auto p-0.5">{variants.map((x) => (
            <label key={x.id} className="flex min-h-10 items-center rounded-md border border-input bg-card px-3 text-sm has-checked:border-primary has-checked:bg-accent has-checked:font-medium has-focus-visible:outline-2 has-focus-visible:outline-ring has-disabled:opacity-50">
              <input type="radio" name="variant_id" value={x.id} required disabled={x.stock === 0} checked={chosen === x.id} onChange={() => setChosen(x.id)} className="sr-only" />{x.name}
            </label>))}</div>
          {v?.price_cny != null && <p className="num mt-2 font-medium">{rate ? mnt(Math.ceil(v.price_cny * rate)) : ""} <span className="font-normal text-muted-foreground">{cny(v.price_cny)}</span></p>}
        </fieldset>
      )}
      <div className="flex items-end gap-3">
        <Field label={t("product.quantity")} className="w-28"><Input type="number" name="quantity" inputMode="numeric" min={min} max={v?.stock ?? 999} defaultValue={min} required /></Field>
        <Submit size="lg" className="flex-1 sm:flex-none">{t("product.add_to_cart")}</Submit>
      </div>
    </ActionForm>
  );
}
