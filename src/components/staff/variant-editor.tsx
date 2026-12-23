"use client";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useT } from "@/lib/i18n/client";

type V = { external_id: string | null; name: string; price_cny: number | null; stock: number | null };
export function VariantEditor({ initial }: { initial: V[] }) {
  const t = useT();
  const [rows, setRows] = useState<(V & { key: number })[]>(() => initial.map((v, key) => ({ ...v, key })));
  const [next, setNext] = useState(initial.length);
  const set = (key: number, patch: Partial<V>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const num = (s: string) => (s === "" ? null : Number(s));
  return (
    <fieldset className="space-y-2"><legend className="text-sm font-medium">{t("staff.variants")}</legend><p className="text-sm text-muted-foreground">{t("staff.variants_hint")}</p>
      <input type="hidden" name="variants" value={JSON.stringify(rows.filter((r) => r.name.trim()).map(({ external_id, name, price_cny, stock }) => ({ external_id, name, price_cny, stock })))} />
      {rows.map((r) => <div key={r.key} className="grid grid-cols-[1fr_6rem_5rem_auto] gap-2"><Input aria-label={t("product.variant")} placeholder={t("product.variant")} value={r.name} onChange={(e) => set(r.key, { name: e.target.value })} /><Input aria-label="¥" placeholder="¥" type="number" step="0.01" min="0.01" value={r.price_cny ?? ""} onChange={(e) => set(r.key, { price_cny: num(e.target.value) })} /><Input aria-label={t("staff.stock")} placeholder={t("staff.stock")} type="number" min="0" value={r.stock ?? ""} onChange={(e) => set(r.key, { stock: num(e.target.value) })} /><Button type="button" variant="ghost" onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))}>{t("common.remove")}</Button></div>)}
      <Button type="button" variant="outline" size="sm" onClick={() => { setRows((x) => [...x, { key: next, external_id: null, name: "", price_cny: null, stock: null }]); setNext(next + 1); }}>{t("staff.add_variant")}</Button>
    </fieldset>
  );
}
