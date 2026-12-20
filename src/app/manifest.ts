import type { MetadataRoute } from "next";
import { APP_NAME, APP_TAGLINE } from "@/lib/brand";

/** Web app manifest: makes the app installable ("Add to home screen" / desktop install). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: APP_NAME,
    short_name: "Negocio",
    description: APP_TAGLINE,
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f3f5f8",
    theme_color: "#ffd23f",
    lang: "es",
    categories: ["business", "finance", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Nueva venta", url: "/ventas/nueva?tipo=productos", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Nuevo gasto", url: "/gastos/nuevo", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
