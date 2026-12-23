import type { Locale } from "@/lib/i18n/messages";

const group = (n: number, digits = 0) => new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(n);
export const mnt = (n: number | null | undefined) => (n == null ? "–" : `${group(n)}₮`);
export const cny = (n: number | null | undefined) => (n == null ? "–" : `¥${new Intl.NumberFormat("en-US", { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n)}`);
export const kg = (n: number | null | undefined) => (n == null ? "–" : `${group(n, 3)} кг`);

/** Fixed numeric form in Ulaanbaatar time: reads the same in all three languages and on every server. */
export function date(v: string | null | undefined, time = false) {
  if (!v) return "–";
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ulaanbaatar", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(new Date(v)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}${time ? ` ${p.hour}:${p.minute}` : ""}`;
}

type Titled = { title_mn: string | null; title_en: string | null; title_original: string | null };
export const productTitle = (p: Titled, l: Locale) =>
  (l === "mn" ? p.title_mn ?? p.title_en : l === "en" ? p.title_en : null) ?? p.title_original ?? p.title_mn ?? p.title_en ?? "–";

type Named = { name_mn: string; name_en: string; name_zh: string };
export const localName = (x: Named, l: Locale) => x[`name_${l}`];
