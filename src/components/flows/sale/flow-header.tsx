"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";

/** Flow header whose back control is either a step-back button or a link out of the flow. */
export function SaleHeader({ title, onBack, backHref }: { title: string; onBack?: () => void; backHref?: string }) {
  const tCommon = useTranslations("common");
  const cls = "flex h-11 w-11 items-center justify-center rounded-full hover:bg-black/5 md:h-9 md:w-9 md:border md:border-line md:bg-white";
  return (
    <header className="sticky top-0 z-30 bg-brand md:static md:bg-transparent">
      <div className="flex h-16 items-center gap-2 px-2 md:h-auto md:px-0 md:pb-2 md:pt-7">
        {onBack ? (
          <button type="button" onClick={onBack} className={cls} aria-label={tCommon("back")}>
            <ArrowLeft size={22} />
          </button>
        ) : (
          <Link href={backHref ?? "/balance"} className={cls} aria-label={tCommon("back")}>
            <ArrowLeft size={22} />
          </Link>
        )}
        <h1 className="truncate text-lg font-bold md:text-2xl md:tracking-tight">{title}</h1>
      </div>
    </header>
  );
}
