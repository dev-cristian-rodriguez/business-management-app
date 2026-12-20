import { BookOpenText, FileText, HandCoins, House, LayoutGrid, Package, Settings, Truck, Users, Wallet } from "lucide-react";

export const MAIN_NAV = [
  { href: "/", label: "Inicio", icon: House },
  { href: "/balance", label: "Balance", icon: BookOpenText },
  { href: "/deudas", label: "Deudas", icon: HandCoins },
  { href: "/inventario", label: "Inventario", icon: Package },
];
export const MORE_NAV = [
  { href: "/clientes", label: "Clientes", icon: Users },
  { href: "/proveedores", label: "Proveedores", icon: Truck },
  { href: "/cotizaciones", label: "Cotizaciones", icon: FileText },
  { href: "/caja", label: "Cierre de caja", icon: Wallet },
  { href: "/configuracion", label: "Configuración", icon: Settings },
];
export const MOBILE_MORE = { href: "/mas", label: "Más", icon: LayoutGrid };

export function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
