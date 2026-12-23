import { Bell, Bot, House, Search, ShoppingCart, UserRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { LocaleSwitch } from "@/components/shop/locale-switch";
import { getRoles, getUser } from "@/lib/auth";
import { getLocale, getT } from "@/lib/i18n/server";
import { supabaseServer } from "@/lib/supabase/server";

const Count = ({ n }: { n: number }) => n > 0 && <span className="num absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-destructive px-1 text-center text-xs leading-5 font-semibold text-destructive-foreground">{n > 99 ? "99+" : n}</span>;

export default async function ShopLayout({ children }: { children: ReactNode }) {
  const [t, locale, user, roles, db] = await Promise.all([getT(), getLocale(), getUser(), getRoles(), supabaseServer()]);
  const [cart, unread] = user ? await Promise.all([
    db.from("cart_items").select("id", { count: "exact", head: true }),
    db.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null),
  ]) : [null, null];
  const nav = [["/assistant", t("nav.assistant")], ["/search", t("nav.search")], ["/cargo", t("nav.cargo")], ["/guide", t("nav.guide")]] as const;
  const accountHref = user ? "/account" : "/login";
  return (
    <div className="flex min-h-dvh flex-col pb-16 md:pb-0">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3">{t("nav.skip")}</a>
      <header className="bg-deep text-deep-foreground">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-5 px-4">
          <Link href="/" className="font-heading text-lg font-bold tracking-tight">{process.env.NEXT_PUBLIC_SITE_NAME || "Shoping"}</Link>
          <nav aria-label={t("nav.main")} className="hidden gap-1 text-sm md:flex">
            {nav.map(([href, label]) => <Link key={href} href={href} className="rounded-sm px-2.5 py-2 hover:bg-white/10">{label}</Link>)}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            {roles.admin && <Link href="/admin" className="rounded-sm px-2.5 py-2 text-sm hover:bg-white/10">{t("nav.admin")}</Link>}
            {roles.agent && !roles.admin && <Link href="/agent" className="rounded-sm px-2.5 py-2 text-sm hover:bg-white/10">{t("nav.agent")}</Link>}
            {roles.support && !roles.admin && <Link href="/admin/support" className="rounded-sm px-2.5 py-2 text-sm hover:bg-white/10">{t("nav.support_desk")}</Link>}
            <LocaleSwitch locale={locale} label={t("nav.language")} />
            {user && <Link href="/account/notifications" aria-label={t("nav.notifications")} className="relative grid size-10 place-items-center rounded-sm hover:bg-white/10"><Bell className="size-5" /><Count n={unread?.count ?? 0} /></Link>}
            <Link href="/cart" aria-label={t("nav.cart")} className="relative hidden size-10 place-items-center rounded-sm hover:bg-white/10 md:grid"><ShoppingCart className="size-5" /><Count n={cart?.count ?? 0} /></Link>
            <Link href={accountHref} className="hidden rounded-sm px-2.5 py-2 text-sm hover:bg-white/10 md:block">{user ? t("nav.account") : t("auth.sign_in")}</Link>
          </div>
        </div>
      </header>
      <main id="main" className="flex-1">{children}</main>
      <footer className="mt-16 border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-10 gap-y-3 px-4 py-8 text-sm text-muted-foreground">
          <p className="max-w-prose">{t("footer.about")}</p>
          <nav className="flex flex-wrap gap-5">{nav.slice(2).map(([href, label]) => <Link key={href} href={href} className="hover:text-foreground hover:underline">{label}</Link>)}
            <Link href="/account/support" className="hover:text-foreground hover:underline">{t("nav.support")}</Link></nav>
        </div>
      </footer>
      <nav aria-label={t("nav.main")} className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t bg-card text-xs md:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        {([["/", House, t("nav.home")], ["/search", Search, t("nav.search")], ["/assistant", Bot, t("nav.assistant_short")], ["/cart", ShoppingCart, t("nav.cart")], [accountHref, UserRound, user ? t("nav.account") : t("auth.sign_in")]] as const).map(([href, Icon, label]) => (
          <Link key={href} href={href} className="relative flex h-16 flex-col items-center justify-center gap-1 px-1">
            <span className="relative"><Icon className="size-5" />{href === "/cart" && <span className="absolute -top-1 -right-2"><Count n={cart?.count ?? 0} /></span>}</span><span className="max-w-full truncate">{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
