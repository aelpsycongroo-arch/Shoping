import { MARKET_NAMES } from "@/components/shop/product";
import type { T } from "@/lib/i18n/messages";

/** Says which marketplaces were not searched, so an empty shelf is never mistaken for "nothing exists". */
export function SourceNotes({ sources, t }: { sources: { marketplace: string; state: string }[]; t: T }) {
  const names = (s: string) => sources.filter((x) => x.state === s).map((x) => MARKET_NAMES[x.marketplace] ?? x.marketplace).join(", ");
  const off = names("not_connected"), failed = names("failed");
  if (!off && !failed) return null;
  return <div className="mb-5 space-y-1 text-sm text-muted-foreground">{off && <p>{t("search.not_connected", { names: off })}</p>}{failed && <p>{t("search.failed", { names: failed })}</p>}</div>;
}
