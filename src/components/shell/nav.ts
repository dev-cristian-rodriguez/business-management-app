import { BookOpenText, FileText, HandCoins, House, LayoutGrid, Package, Settings, Truck, Users, Wallet } from "lucide-react";

/** `key` → label `shell.nav.<key>` (and description `shell.navDesc.<key>` for MORE_NAV), translated at render time. */
export const MAIN_NAV = [
  { href: "/", key: "home", icon: House },
  { href: "/balance", key: "balance", icon: BookOpenText },
  { href: "/deudas", key: "debts", icon: HandCoins },
  { href: "/inventario", key: "inventory", icon: Package },
] as const;
export const MORE_NAV = [
  { href: "/clientes", key: "customers", icon: Users },
  { href: "/proveedores", key: "suppliers", icon: Truck },
  { href: "/cotizaciones", key: "quotes", icon: FileText },
  { href: "/caja", key: "cash", icon: Wallet },
  { href: "/configuracion", key: "settings", icon: Settings },
] as const;
export const MOBILE_MORE = { href: "/mas", key: "more", icon: LayoutGrid } as const;

export type NavItem = (typeof MAIN_NAV)[number] | (typeof MORE_NAV)[number] | typeof MOBILE_MORE;

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
