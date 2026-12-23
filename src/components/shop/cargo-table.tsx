import { Empty, Table } from "@/components/ui/misc";
import type { getCargo } from "@/lib/catalogue";
import { kg, mnt } from "@/lib/format";
import type { Key, T } from "@/lib/i18n/messages";

export function CargoTable({ cargo, t }: { cargo: Awaited<ReturnType<typeof getCargo>>; t: T }) {
  const rows = cargo.flatMap((c) => c.rates.map((r) => ({ c, r })));
  if (!rows.length) return <Empty title={t("cargo.none")}>{t("cargo.none_hint")}</Empty>;
  return (
    <Table head={[t("cargo.company"), t("cargo.method"), t("cargo.price_kg"), t("cargo.min_weight"), t("cargo.time")]}>
      {rows.map(({ c, r }) => (
        <tr key={r.id}><td className="font-medium">{c.name}</td><td>{t(`method.${r.method}` as Key)}</td><td className="num">{mnt(r.price_per_kg_mnt)}</td>
          <td className="num">{r.min_weight_kg ? kg(r.min_weight_kg) : t("cargo.no_min")}</td><td className="num whitespace-nowrap">{t("cargo.days", { min: r.days_min, max: r.days_max })}</td></tr>
      ))}
    </Table>
  );
}
