import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/actions/auth";
import { LocaleSwitch } from "@/components/shop/locale-switch";
import { SideNav } from "@/components/side-nav";
import { getRoles, requireUser } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n/client";
import { messagesFor } from "@/lib/i18n/messages";
import { getLocale, getT } from "@/lib/i18n/server";

export const metadata = { robots: { index: false } };

/** Navigation only. Every page and every database function checks the role itself. */
export default async function StaffLayout({ children }: { children: ReactNode }) {
  await requireUser("/agent");
  const [t, locale, roles] = await Promise.all([getT(), getLocale(), getRoles()]);
  const items = [
    ...(roles.admin ? [{ href: "/admin", label: t("account.overview"), exact: true }, { href: "/admin/orders", label: t("staff.orders") }] : []),
    ...(roles.agent ? [{ href: "/agent", label: t("staff.queue"), exact: true }, { href: "/agent/requests", label: t("account.requests") }, { href: "/agent/quote", label: t("staff.add_product") }] : []),
    ...(roles.admin ? [["payments", "staff.payments"], ["refunds", "refund.title"], ["products", "staff.products"], ["cargo", "nav.cargo"], ["pricing", "staff.pricing"], ["marketplaces", "staff.integrations"], ["users", "staff.users"]].map(([p, k]) => ({ href: `/admin/${p}`, label: t(k as "nav.cargo") })) : []),
    ...(roles.support ? [{ href: "/admin/support", label: t("nav.support_desk") }] : []),
    ...(roles.admin ? [{ href: "/admin/settings", label: t("staff.settings") }, { href: "/admin/audit", label: t("staff.audit") }] : []),
  ];
  return (
    <I18nProvider locale={locale} messages={messagesFor(locale, true)}>
      <header className="bg-deep text-deep-foreground"><div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 whitespace-nowrap">
        <p className="font-heading font-bold">{process.env.NEXT_PUBLIC_SITE_NAME || "Shoping"} <span className="hidden font-normal text-deep-muted sm:inline">{t("staff.area")}</span></p>
        <div className="flex items-center gap-3 text-sm"><LocaleSwitch locale={locale} label={t("nav.language")} /><Link href="/" className="hover:underline">{t("staff.to_shop")}</Link><form action={signOut}><button className="min-h-10 hover:underline">{t("auth.sign_out")}</button></form></div></div></header>
      <div className="mx-auto grid max-w-7xl gap-5 px-4 py-5 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-8"><SideNav label={t("staff.area")} items={items} /><main className="min-w-0">{children}</main></div>
    </I18nProvider>
  );
}
