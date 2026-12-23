"use client";
import { createContext, use, useMemo, type ReactNode } from "react";
import type { Key, Locale, T } from "./messages";

const Ctx = createContext<{ locale: Locale; messages: Record<string, string> }>({ locale: "mn", messages: {} });

/** The server sends only the active language to the browser. */
export const I18nProvider = ({ locale, messages, children }: { locale: Locale; messages: Record<string, string>; children: ReactNode }) => (
  <Ctx value={{ locale, messages }}>{children}</Ctx>
);
export const useLocale = () => use(Ctx).locale;
export function useT(): T {
  const { messages } = use(Ctx);
  return useMemo(() => (key: Key, vars?: Record<string, string | number>) =>
    (messages[key] ?? key).replace(/\{(\w+)\}/g, (_, k: string) => String(vars?.[k] ?? `{${k}}`)), [messages]);
}
/** Unknown codes fall back to a generic message instead of showing the code. */
export function useErrorText() {
  const { messages } = use(Ctx);
  return (code: string) => messages[`error.${code}`] ?? messages["error.unexpected"] ?? code;
}
