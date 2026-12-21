"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { BusinessSwitcher } from "./businessSwitcher";

/**
 * Top of the main sections. Mobile: brand bar (yellow; dark in dark mode, see --color-bar) with business switcher and search.
 * Desktop: page title (+ optional subtitle) and the page's actions; search lives in the top bar.
 */
export function MainHeader({
  title,
  subtitle,
  actions,
  desktopActions,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  /** Shown in both headers (mobile yellow bar and desktop title row). */
  actions?: ReactNode;
  /** Shown only in the desktop title row (after `actions`). */
  desktopActions?: ReactNode;
  children?: ReactNode;
}) {
  const tCommon = useTranslations("common");
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-bar-line bg-bar text-bar-ink md:hidden print:hidden">
        <div className="flex h-[72px] items-center gap-2 px-4">
          <div className="min-w-0 flex-1">
            <BusinessSwitcher variant="bar" />
          </div>
          {actions}
          <Link href="/search" className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-bar-ink/10" aria-label={tCommon("search")}>
            <Search size={24} strokeWidth={2.25} />
          </Link>
        </div>
        {children}
      </header>
      <header className="hidden items-end justify-between gap-4 pb-5 pt-7 md:flex print:hidden">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold leading-tight tracking-tight">{title}</h1>
          {subtitle ? <p className="mt-1 text-sm text-muted">{subtitle}</p> : null}
        </div>
        {actions || desktopActions ? (
          <div className="flex shrink-0 items-center gap-2">
            {actions}
            {desktopActions}
          </div>
        ) : null}
      </header>
      {children ? <div className="hidden md:block">{children}</div> : null}
    </>
  );
}
