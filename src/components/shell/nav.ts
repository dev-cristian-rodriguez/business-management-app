import type { Role } from "@prisma/client";
import { Activity, BarChart3, BookOpenText, FileText, HandCoins, House, LayoutGrid, Package, Settings, Truck, Users, Wallet } from "lucide-react";
import { can } from "@/lib/catalog";

/** `key` → label `shell.nav.<key>` (and description `shell.navDesc.<key>` for MORE_NAV), translated at render time. */
export const MAIN_NAV = [
  { href: "/", key: "home", icon: House },
  { href: "/balance", key: "balance", icon: BookOpenText },
  { href: "/debts", key: "debts", icon: HandCoins },
  { href: "/inventory", key: "inventory", icon: Package },
] as const;
export const MORE_NAV = [
  { href: "/clients", key: "customers", icon: Users },
  { href: "/suppliers", key: "suppliers", icon: Truck },
  { href: "/quotes", key: "quotes", icon: FileText },
  { href: "/cash", key: "cash", icon: Wallet },
  { href: "/reports", key: "reports", icon: BarChart3 },
  { href: "/activity", key: "activity", icon: Activity, adminOnly: true },
  { href: "/settings", key: "settings", icon: Settings },
] as const;

/** MORE_NAV entries this role can open (`adminOnly` → owners and admins). */
export function moreNavFor(role: Role) {
  return MORE_NAV.filter((n) => !("adminOnly" in n) || can.manageBusiness(role));
}
export const MOBILE_MORE = { href: "/more", key: "more", icon: LayoutGrid } as const;

export type NavItem = (typeof MAIN_NAV)[number] | (typeof MORE_NAV)[number] | typeof MOBILE_MORE;

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
