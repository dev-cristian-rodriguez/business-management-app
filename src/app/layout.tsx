import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import { getTranslations } from "next-intl/server";
import { ServiceWorkerRegister } from "@/components/sw-register";
import { LOCALE_TAG } from "@/i18n/config";
import { I18nProvider } from "@/i18n/provider";
import { getUiLocale } from "@/i18n/server";
import { APP_NAME } from "@/lib/brand";
import "./globals.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell");
  return {
    title: { default: APP_NAME, template: `%s · ${APP_NAME}` },
    description: t("tagline"),
    applicationName: APP_NAME,
    appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
    icons: { apple: "/icons/apple-touch-icon.png" },
  };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", themeColor: "#ffd23f" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getUiLocale();
  return (
    <html lang={LOCALE_TAG[locale]} className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <I18nProvider>{children}</I18nProvider>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
