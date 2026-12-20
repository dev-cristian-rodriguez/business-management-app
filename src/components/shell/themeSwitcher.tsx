"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { applyTheme, isTheme, THEMES, type Theme } from "@/lib/theme";
import { cn } from "../ui/core";

const ICON = { system: Monitor, light: Sun, dark: Moon } as const;

/** System / Light / Dark segmented control. Applies instantly and is remembered per device. */
export function ThemeSwitcher({ className }: { className?: string }) {
  const t = useTranslations("shell.theme");
  const [theme, setTheme] = useState<Theme>("system");
  useEffect(() => {
    const current = document.documentElement.dataset.theme;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from the <html> attribute
    if (isTheme(current)) setTheme(current);
  }, []);
  return (
    <div role="radiogroup" aria-label={t("system")} className={cn("grid grid-cols-3 gap-1 rounded-xl bg-surface p-1", className)}>
      {THEMES.map((k) => {
        const Icon = ICON[k];
        const on = theme === k;
        return (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => (applyTheme(k), setTheme(k))}
            className={cn("flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition", on ? "bg-card text-ink shadow-card" : "text-muted hover:text-ink")}
          >
            <Icon size={14} /> {t(k)}
          </button>
        );
      })}
    </div>
  );
}
