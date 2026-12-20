import type { MetadataRoute } from "next";
import { getTranslations } from "next-intl/server";
import { LOCALE_TAG } from "@/i18n/config";
import { getUiLocale } from "@/i18n/server";
import { APP_NAME } from "@/lib/brand";

/** Web app manifest: makes the app installable ("Add to home screen" / desktop install). */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const [t, locale] = await Promise.all([getTranslations("shell"), getUiLocale()]);
  return {
    name: APP_NAME,
    short_name: t("manifest.shortName"),
    description: t("tagline"),
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f3f5f8",
    theme_color: "#ffd23f",
    lang: LOCALE_TAG[locale],
    categories: ["business", "finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: t("manifest.newSale"), url: "/ventas/nueva?tipo=productos", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: t("manifest.newExpense"), url: "/gastos/nuevo", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
