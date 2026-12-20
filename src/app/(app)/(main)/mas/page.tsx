import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { LogoutButton } from "@/components/logout-button";
import { MORE_NAV } from "@/components/shell/nav";
import { MainHeader } from "@/components/shell/main-header";
import { Avatar, Card } from "@/components/ui/core";
import { ROLE_LABEL } from "@/lib/catalog";
import { requirePage } from "@/server/auth";

export const metadata: Metadata = { title: "Más" };

const DESC: Record<string, string> = {
  "/clientes": "Contactos, deudas e historial de compras",
  "/proveedores": "Quién te vende y cuánto le debes",
  "/cotizaciones": "Crea, comparte y convierte en venta",
  "/caja": "Cuadra el efectivo del día",
  "/configuracion": "Negocio, equipo, categorías y cuenta",
};

export default async function MorePage() {
  const { user, business, role } = await requirePage();
  return (
    <>
      <MainHeader title="Más" />
      <div className="px-4 pt-4 md:px-0">
        <Card className="flex items-center gap-4 p-4">
          <Avatar name={user.name} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-lg font-bold">{user.name}</p>
            <p className="truncate text-sm text-muted">{user.email}</p>
            <p className="text-sm text-muted">
              {ROLE_LABEL[role]} en {business.name}
            </p>
          </div>
        </Card>
        <Card className="mt-4 divide-y divide-line overflow-hidden">
          {MORE_NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} className="flex items-center gap-4 px-4 py-4 transition hover:bg-surface/70">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft">
                <Icon size={21} />
              </span>
              <span className="flex-1">
                <span className="block font-semibold">{label}</span>
                <span className="block text-sm text-muted">{DESC[href]}</span>
              </span>
              <ChevronRight size={18} className="text-subtle" />
            </Link>
          ))}
        </Card>
        <LogoutButton />
      </div>
    </>
  );
}
