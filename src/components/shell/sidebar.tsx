"use client";

import { LogOut, MinusCircle, PlusCircle } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { APP_NAME } from "@/lib/brand";
import { useApp } from "./app-provider";
import { BusinessSwitcher, logout } from "./business-switcher";
import { isActive, MAIN_NAV, MORE_NAV } from "./nav";
import { Avatar, cn } from "../ui/core";
import { Logo } from "../ui/logo";

function NavLink({ href, label, icon: Icon }: (typeof MAIN_NAV)[number]) {
  const pathname = usePathname();
  const active = isActive(pathname, href);
  return (
    <Link
      href={href}
      className={cn("flex h-10 items-center gap-3 rounded-xl px-3 text-[14.5px] font-medium transition", active ? "bg-ink text-white shadow-sm" : "text-muted hover:bg-surface hover:text-ink")}
    >
      <Icon size={18} strokeWidth={active ? 2.25 : 2} />
      {label}
    </Link>
  );
}

export function Sidebar() {
  const { session, openSaleChooser } = useApp();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[264px] shrink-0 flex-col border-r border-line bg-white/70 px-4 py-5 backdrop-blur md:flex print:hidden">
      <Link href="/" className="mb-5 flex items-center gap-2.5 px-2">
        <Logo />
        <span className="text-[15px] font-bold tracking-tight">{APP_NAME}</span>
      </Link>
      <BusinessSwitcher variant="sidebar" />
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button onClick={() => openSaleChooser()} className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-income text-sm font-semibold text-white transition hover:brightness-110">
          <PlusCircle size={16} /> Venta
        </button>
        <Link href="/gastos/nuevo" className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-expense text-sm font-semibold text-white transition hover:brightness-110">
          <MinusCircle size={16} /> Gasto
        </Link>
      </div>
      <nav className="mt-6 flex flex-1 flex-col gap-1 overflow-y-auto">
        <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-subtle">General</p>
        {MAIN_NAV.map((n) => (
          <NavLink key={n.href} {...n} />
        ))}
        <p className="px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-wider text-subtle">Gestión</p>
        {MORE_NAV.map((n) => (
          <NavLink key={n.href} {...n} />
        ))}
      </nav>
      <div className="mt-4 flex items-center gap-3 rounded-2xl border border-line bg-white p-2.5">
        <Avatar name={session.user.name} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{session.user.name}</p>
          <p className="truncate text-xs text-muted">{session.user.email}</p>
        </div>
        <button onClick={logout} className="rounded-lg p-2 text-muted hover:bg-surface hover:text-expense" aria-label="Cerrar sesión" title="Cerrar sesión">
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  );
}
