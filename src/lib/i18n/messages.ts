import { shop } from "./shop";
import { staff } from "./staff";

export const LOCALES = ["mn", "en", "zh"] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = "locale";
export const isLocale = (v: unknown): v is Locale => LOCALES.includes(v as Locale);

export type Key = keyof typeof shop | keyof typeof staff;
export type T = (key: Key, vars?: Record<string, string | number>) => string;
/** [Mongolian, English, Chinese] */
export type Entry = readonly [string, string, string];

const all: Record<string, Entry> = { ...shop, ...staff };

export function translator(locale: Locale): T {
  const i = LOCALES.indexOf(locale);
  return (key, vars) => (all[key]?.[i] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => String(vars?.[k] ?? `{${k}}`));
}

/** One language for client components. Staff strings are added only on staff pages. */
export function messagesFor(locale: Locale, withStaff = false): Record<string, string> {
  const i = LOCALES.indexOf(locale);
  return Object.fromEntries(Object.entries(withStaff ? all : (shop as Record<string, Entry>)).map(([k, v]) => [k, v[i]]));
}
