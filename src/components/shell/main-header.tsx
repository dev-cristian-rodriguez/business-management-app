"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { BusinessSwitcher } from "./business-switcher";

/** Top of the main sections: yellow bar with business switcher (mobile) / title row (desktop). */
export function MainHeader({ title, actions, children }: { title: string; actions?: ReactNode; children?: ReactNode }) {
  const t = useTranslations("shell.header");
  const tCommon = useTranslations("common");
  return (
    <>
      <header className="sticky top-0 z-30 bg-brand md:hidden print:hidden">
        <div className="flex h-[72px] items-center gap-2 px-4">
          <div className="min-w-0 flex-1">
            <BusinessSwitcher variant="bar" />
          </div>
          {actions}
          <Link href="/buscar" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-black/5" aria-label={tCommon("search")}>
            <Search size={24} strokeWidth={2.25} />
          </Link>
        </div>
        {children}
      </header>
      <header className="hidden items-center justify-between gap-4 pb-4 pt-7 md:flex print:hidden">
        <h1 className="text-[28px] font-bold tracking-tight">{title}</h1>
        <div className="flex items-center gap-2">
          {actions}
          <Link href="/buscar" className="flex h-10 w-64 shrink-0 items-center whitespace-nowrap gap-2 rounded-xl border border-line bg-white px-3 text-sm text-subtle shadow-card transition hover:border-ink/30">
            <Search size={16} /> {t("searchPlaceholder")}
          </Link>
        </div>
      </header>
      {children ? <div className="hidden md:block">{children}</div> : null}
    </>
  );
}
