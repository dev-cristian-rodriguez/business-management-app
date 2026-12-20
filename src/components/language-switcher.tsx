"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LOCALE_NAME, LOCALES, type Locale } from "@/i18n/config";
import { send } from "@/lib/client-api";
import { cn } from "./ui/core";

/**
 * Language picker. `variant="select"` for settings rows, `"compact"` for the auth pages.
 * The choice is stored on the account (when signed in) and in a cookie.
 */
export function LanguageSwitcher({ variant = "select", className }: { variant?: "select" | "compact"; className?: string }) {
  const t = useTranslations("common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [pending, start] = useTransition();

  const change = (next: Locale) => {
    if (next === locale) return;
    start(async () => {
      await send("POST", "/api/locale", { locale: next });
      router.refresh();
    });
  };

  return (
    <label className={cn("relative inline-flex items-center", pending && "opacity-60", className)}>
      <span className="sr-only">{t("language")}</span>
      <Languages className={cn("pointer-events-none absolute left-3 size-4 text-muted", variant === "compact" && "left-2.5")} aria-hidden />
      <select
        value={locale}
        disabled={pending}
        onChange={(e) => change(e.target.value as Locale)}
        className={cn(
          "appearance-none rounded-xl border border-line bg-white font-medium text-ink outline-none focus-visible:ring-2 focus-visible:ring-brand",
          variant === "compact" ? "h-9 pl-8 pr-3 text-sm" : "h-11 w-full pl-9 pr-4 text-[15px]",
        )}
      >
        {LOCALES.map((l) => (
          <option key={l} value={l}>
            {LOCALE_NAME[l]}
          </option>
        ))}
      </select>
    </label>
  );
}
