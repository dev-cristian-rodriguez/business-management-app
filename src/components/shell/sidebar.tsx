"use client";

import { ChevronsLeft, ChevronsRight, ChevronsUpDown, LogOut, Plus, Settings } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { APP_NAME } from "@/lib/brand";
import { useApp } from "./appProvider";
import { BusinessSwitcher, logout } from "./businessSwitcher";
import { isActive, MAIN_NAV, moreNavFor, type NavItem } from "./nav";
import { ThemeSwitcher } from "./themeSwitcher";
import { Avatar, cn } from "../ui/core";
import { Logo } from "../ui/logo";
import { Menu, MenuLabel, MenuLink, MenuSeparator } from "../ui/menu";

export const SIDEBAR_COOKIE = "bm_sidebar";

function NavLink({ href, k, icon: Icon, collapsed }: { href: string; k: NavItem["key"]; icon: NavItem["icon"]; collapsed: boolean }) {
  const pathname = usePathname();
  const t = useTranslations("shell.nav");
  const active = isActive(pathname, href);
  return (
    <Link
      href={href}
      title={collapsed ? t(k) : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex h-10 items-center gap-3 rounded-xl text-[14px] font-medium transition",
        collapsed ? "justify-center px-0" : "px-3",
        active ? "bg-surface text-ink" : "text-muted hover:bg-surface/70 hover:text-ink",
      )}
    >
      {active ? <span className={cn("absolute top-2 h-6 w-1 rounded-r-full bg-brand", collapsed ? "-left-3" : "-left-4")} aria-hidden /> : null}
      <Icon size={18} strokeWidth={active ? 2.3 : 1.9} className={active ? "text-ink" : "text-subtle transition group-hover:text-ink"} />
      {collapsed ? null : <span className="truncate">{t(k)}</span>}
    </Link>
  );
}

/** Desktop navigation. Collapses to icons (remembered in a cookie so the server renders it right). */
export function Sidebar({ initialCollapsed = false }: { initialCollapsed?: boolean }) {
  const { session, openSaleChooser } = useApp();
  const t = useTranslations("shell");
  const tCommon = useTranslations("common");
  const [collapsed, setCollapsed] = useState(initialCollapsed);

  function toggle() {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${SIDEBAR_COOKIE}=${next ? "collapsed" : "open"}; path=/; max-age=31536000; samesite=lax`;
  }

  return (
    <aside
      className={cn(
        "sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-card py-5 transition-[width] duration-200 md:flex print:hidden",
        collapsed ? "w-[76px] px-3" : "w-[260px] px-4",
      )}
    >
      <div className={cn("mb-5 flex items-center", collapsed ? "justify-center" : "justify-between gap-2 px-1")}>
        <Link href="/" className="flex min-w-0 items-center gap-2.5" title={collapsed ? APP_NAME : undefined}>
          <Logo />
          {collapsed ? null : <span className="truncate text-[15px] font-bold tracking-tight">{APP_NAME}</span>}
        </Link>
        {collapsed ? null : (
          <button type="button" onClick={toggle} className="rounded-lg p-1.5 text-subtle transition hover:bg-surface hover:text-ink" aria-label={t("sidebar.collapse")} title={t("sidebar.collapse")}>
            <ChevronsLeft size={17} />
          </button>
        )}
      </div>

      <BusinessSwitcher variant={collapsed ? "compact" : "sidebar"} />

      <button
        type="button"
        onClick={() => openSaleChooser()}
        title={collapsed ? t("sidebar.newSale") : undefined}
        className={cn("mt-4 flex h-10 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-[#16212e] shadow-card transition hover:bg-brand-strong", collapsed && "px-0")}
      >
        <Plus size={17} strokeWidth={2.5} />
        {collapsed ? null : t("sidebar.newSale")}
      </button>

      <nav className="thin-scrollbar mt-6 flex flex-1 flex-col gap-0.5 overflow-y-auto overflow-x-hidden">
        {collapsed ? null : <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-subtle">{t("sidebar.general")}</p>}
        {MAIN_NAV.map((n) => (
          <NavLink key={n.href} href={n.href} k={n.key} icon={n.icon} collapsed={collapsed} />
        ))}
        {collapsed ? <div className="mx-2 my-3 h-px bg-line" /> : <p className="px-3 pb-1.5 pt-5 text-[11px] font-semibold uppercase tracking-wider text-subtle">{t("sidebar.management")}</p>}
        {moreNavFor(session.role).map((n) => (
          <NavLink key={n.href} href={n.href} k={n.key} icon={n.icon} collapsed={collapsed} />
        ))}
      </nav>

      {collapsed ? (
        <button type="button" onClick={toggle} className="mb-2 flex h-9 items-center justify-center rounded-lg text-subtle transition hover:bg-surface hover:text-ink" aria-label={t("sidebar.expand")} title={t("sidebar.expand")}>
          <ChevronsRight size={17} />
        </button>
      ) : null}

      <Menu
        side="top"
        align="start"
        label={t("user.menu")}
        panelClassName="w-64"
        trigger={({ open, toggle: toggleMenu, id }) => (
          <button
            type="button"
            onClick={toggleMenu}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-controls={open ? id : undefined}
            title={collapsed ? session.user.name : undefined}
            className={cn("flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-surface", open && "bg-surface", collapsed && "justify-center")}
          >
            <Avatar name={session.user.name} size="sm" />
            {collapsed ? null : (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{session.user.name}</span>
                  <span className="block truncate text-xs text-muted">{session.user.email}</span>
                </span>
                <ChevronsUpDown size={15} className="shrink-0 text-subtle" />
              </>
            )}
          </button>
        )}
      >
        {(close) => (
          <>
            <div className="px-3 pb-2 pt-1.5">
              <p className="truncate text-sm font-semibold">{session.user.name}</p>
              <p className="truncate text-xs text-muted">{session.user.email}</p>
            </div>
            <MenuSeparator />
            <MenuLabel>{t("user.theme")}</MenuLabel>
            <div className="px-1.5 pb-1.5">
              <ThemeSwitcher />
            </div>
            <MenuSeparator />
            <MenuLink href="/settings?tab=account" onSelect={close} icon={<Settings size={16} />}>
              {t("user.account")}
            </MenuLink>
            <button type="button" role="menuitem" onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-medium text-expense transition hover:bg-expense-soft focus:bg-expense-soft focus:outline-none">
              <LogOut size={16} /> {tCommon("logout")}
            </button>
          </>
        )}
      </Menu>
    </aside>
  );
}
