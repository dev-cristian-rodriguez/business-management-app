import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { getTranslations } from "next-intl/server";
import { ServiceWorkerRegister } from "@/components/swRegister";
import { WebAnalytics } from "@/components/webAnalytics";
import { LOCALE_TAG } from "@/i18n/config";
import { I18nProvider } from "@/i18n/provider";
import { getUiLocale } from "@/i18n/server";
import { APP_NAME } from "@/lib/brand";
import { isTheme, THEME_COOKIE } from "@/lib/theme";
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
  const saved = (await cookies()).get(THEME_COOKIE)?.value;
  const theme = isTheme(saved) ? saved : "system";
  return (
    <html lang={LOCALE_TAG[locale]} data-theme={theme} className={`${GeistSans.variable} ${GeistMono.variable}`}>
      <body>
        <I18nProvider>{children}</I18nProvider>
        <ServiceWorkerRegister />
        {/* `VERCEL` is set by the platform; its script does not exist in dev or on Docker hosts. */}
        {process.env.VERCEL && <WebAnalytics />}
      </body>
    </html>
  );
}
