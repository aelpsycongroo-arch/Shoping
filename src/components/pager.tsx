import Link from "next/link";
import type { T } from "@/lib/i18n/messages";

export function Pager({ page, pages, params, t }: { page: number; pages: number; params: Record<string, string | undefined>; t: T }) {
  if (pages < 2) return null;
  const href = (n: number) => `?${new URLSearchParams([...Object.entries(params).filter((e): e is [string, string] => Boolean(e[1])), ["page", String(n)]])}`;
  const link = "inline-flex min-h-10 items-center text-primary hover:underline";
  return <nav aria-label={t("common.pages")} className="num mt-4 flex items-center gap-5 text-sm">{page > 1 && <Link className={link} href={href(page - 1)}>{t("common.previous")}</Link>}<span>{page} / {pages}</span>{page < pages && <Link className={link} href={href(page + 1)}>{t("common.next")}</Link>}</nav>;
}
