import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { I18nProvider } from "@/lib/i18n/client";
import { messagesFor } from "@/lib/i18n/messages";
import { getLocale, getT } from "@/lib/i18n/server";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  const name = process.env.NEXT_PUBLIC_SITE_NAME || "Shoping";
  return { title: { default: `${name}: ${t("meta.title")}`, template: `%s · ${name}` }, description: t("meta.description"), metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000") };
}
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#143a63" };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale();
  await headers(); // every page is rendered per request so the CSP nonce matches
  return (
    <html lang={locale}>
      <body>
        <I18nProvider locale={locale} messages={messagesFor(locale)}>
          {children}
          <Toaster position="top-center" richColors />
        </I18nProvider>
      </body>
    </html>
  );
}
