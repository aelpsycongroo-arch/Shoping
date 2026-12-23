import type { ReactNode } from "react";
import { signOut } from "@/app/actions/auth";
import { SideNav } from "@/components/side-nav";
import { Button } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata() { return { title: (await getT())("nav.account"), robots: { index: false } }; }

export default async function AccountLayout({ children }: { children: ReactNode }) {
  await requireUser("/account");
  const t = await getT();
  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-10 lg:py-8">
      <div className="min-w-0 space-y-3">
        <SideNav label={t("nav.account")} items={[
          { href: "/account", label: t("account.overview"), exact: true }, { href: "/assistant", label: t("nav.assistant") }, { href: "/search", label: t("account.search") }, { href: "/cart", label: t("nav.cart") },
          { href: "/account/orders", label: t("account.orders") }, { href: "/account/tracking", label: t("account.tracking") }, { href: "/account/requests", label: t("account.requests") }, { href: "/account/saved", label: t("account.saved") },
          { href: "/account/history", label: t("account.history") }, { href: "/account/addresses", label: t("account.addresses") }, { href: "/account/settings", label: t("account.settings") }, { href: "/account/support", label: t("nav.support") },
        ]} />
        <form action={signOut} className="hidden border-t pt-3 lg:block"><Button type="submit" variant="ghost">{t("auth.sign_out")}</Button></form>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
