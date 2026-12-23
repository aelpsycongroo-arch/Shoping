import { Rows } from "@/components/ui/misc";
import type { Quote } from "@/lib/cart";
import { cny, kg, localName, mnt } from "@/lib/format";
import type { Locale, T } from "@/lib/i18n/messages";

export function QuoteRows({ q, locale, t, cargo }: { q: Omit<Quote, "lines" | "problems" | "exchange_rate_at">; locale: Locale; t: T; cargo: boolean }) {
  return (
    <Rows rows={[
      { k: t("quote.items_cny"), v: cny(q.items_total_cny) }, { k: t("quote.rate"), v: `1¥ = ${q.exchange_rate}₮` }, { k: t("quote.items_mnt"), v: mnt(q.items_total_mnt) },
      { k: t("quote.domestic"), v: <>{mnt(q.domestic_shipping_mnt)}{q.domestic_shipping_unknown && <span className="block text-xs text-muted-foreground">{t("quote.domestic_unknown")}</span>}</> },
      ...q.fees.map((f) => ({ k: localName(f, locale), v: mnt(f.amount_mnt) })),
      cargo && { k: <>{t("quote.cargo")}{q.estimated_weight_kg != null && ` (${kg(q.estimated_weight_kg)})`}</>, v: q.cargo_estimate_mnt != null ? mnt(q.cargo_estimate_mnt) : t("quote.cargo_unknown") },
      cargo && { k: t(q.cargo_estimate_mnt == null ? "quote.total_no_cargo" : "quote.total"), v: mnt(q.total_estimate_mnt), strong: true },
      cargo && q.payable_now_mnt !== q.total_estimate_mnt && { k: t("quote.cargo_later"), v: `−${mnt(q.cargo_estimate_mnt)}` },
      { k: t("quote.payable"), v: mnt(q.payable_now_mnt), strong: true },
    ]} />
  );
}
