"use client";

import { ChevronRight, Search } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "./appProvider";
import { MAIN_NAV, MORE_NAV } from "./nav";
import { NewMenu } from "./newMenu";

const WORDS = ["new", "edit", "history", "receipt", "summary", "receivable", "payable"] as const;
type Word = (typeof WORDS)[number];
const isWord = (s: string): s is Word => (WORDS as readonly string[]).includes(s);

/** Desktop-only bar above every signed-in page: breadcrumbs, search (Ctrl/Cmd+K) and "+ New". */
export function TopBar() {
  const pathname = usePathname();
  const { setPaletteOpen } = useApp();
  const t = useTranslations("shell");
  const [mac, setMac] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- platform is only known in the browser
    setMac(/Mac|iPhone|iPad/.test(navigator.platform));
  }, []);

  const segs = pathname.split("/").filter(Boolean);
  const section = [...MAIN_NAV, ...MORE_NAV].find((n) => n.href !== "/" && n.href === `/${segs[0] ?? ""}`);
  const crumbs: { label: string; href?: string }[] = [];
  const balance = { label: t("nav.balance"), href: "/balance" };
  if (!segs.length) crumbs.push({ label: t("nav.home") });
  else if (segs[0] === "sales" || segs[0] === "expenses") {
    // Records live in Balance: "Balance › New sale" / "Balance › New expense".
    crumbs.push(balance, { label: t(segs[0] === "sales" ? "quickActions.newSale" : "quickActions.newExpense") });
  } else if (segs[0] === "transactions") {
    crumbs.push(balance, { label: t("crumbs.transaction"), href: segs[1] ? `/transactions/${segs[1]}` : undefined });
    for (const s of segs.slice(2)) crumbs.push({ label: isWord(s) ? t(`crumbs.${s}`) : t("crumbs.detail") });
  } else {
    crumbs.push(section ? { label: t(`nav.${section.key}`), href: section.href } : { label: t("crumbs.search") });
    for (const s of segs.slice(1)) crumbs.push({ label: isWord(s) ? t(`crumbs.${s}`) : t("crumbs.detail") });
  }
  if (crumbs.length > 1) delete crumbs[crumbs.length - 1].href;

  return (
    <div className="sticky top-0 z-40 hidden h-16 items-center gap-4 border-b border-line bg-surface/85 px-8 backdrop-blur-md md:flex xl:px-10 print:hidden">
      <nav aria-label={t("topbar.breadcrumb")} className="min-w-0 flex-1">
        <ol className="flex min-w-0 items-center gap-1.5 text-sm">
          {crumbs.map((c, i) => (
            <li key={i} className="flex min-w-0 items-center gap-1.5">
              {i > 0 ? <ChevronRight size={14} className="shrink-0 text-subtle" aria-hidden /> : null}
              {c.href && i < crumbs.length - 1 ? (
                <Link href={c.href} className="truncate text-muted transition hover:text-ink">
                  {c.label}
                </Link>
              ) : (
                <span className={i === crumbs.length - 1 ? "truncate font-semibold text-ink" : "truncate text-muted"} aria-current={i === crumbs.length - 1 ? "page" : undefined}>
                  {c.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <button
        type="button"
        onClick={() => setPaletteOpen(true)}
        className="flex h-9 w-72 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm text-subtle shadow-card transition hover:border-line-strong hover:text-muted lg:w-80"
      >
        <Search size={15} />
        <span className="flex-1 truncate text-left">{t("topbar.search")}</span>
        <kbd className="rounded-md border border-line bg-surface px-1.5 py-px text-[11px] font-semibold text-muted">{mac ? "⌘K" : "Ctrl K"}</kbd>
      </button>
      <NewMenu />
    </div>
  );
}
