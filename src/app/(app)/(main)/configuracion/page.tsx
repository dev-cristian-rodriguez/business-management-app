import type { Metadata } from "next";
import Link from "next/link";
import { AccountSettings, BusinessesSettings, BusinessSettings, CategorySettings, TeamSettings } from "@/components/settings";
import { MainHeader } from "@/components/shell/main-header";
import { cn } from "@/components/ui/core";
import { can } from "@/lib/catalog";
import { requirePage } from "@/server/auth";
import { RecurringSettings } from "@/components/recurring-settings";
import { getRecurring, getSettings } from "@/server/queries";

export const metadata: Metadata = { title: "Configuración" };

const TABS = [
  { id: "negocio", label: "Negocio" },
  { id: "equipo", label: "Equipo" },
  { id: "categorias", label: "Categorías de gasto" },
  { id: "recurrentes", label: "Gastos recurrentes" },
  { id: "cuenta", label: "Mi cuenta" },
  { id: "negocios", label: "Mis negocios" },
] as const;

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: raw } = await searchParams;
  const tab = TABS.find((t) => t.id === raw)?.id ?? "negocio";
  const { business, user, role } = await requirePage();
  const [s, recurring] = await Promise.all([getSettings(business.id), tab === "recurrentes" ? getRecurring(business.id) : Promise.resolve([])]);
  return (
    <>
      <MainHeader title="Configuración" />
      <div className="px-4 pt-4 md:px-0">
        <nav className="no-scrollbar -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
          {TABS.map((t) => (
            <Link key={t.id} href={`/configuracion?tab=${t.id}`} replace scroll={false} className={cn("h-10 shrink-0 rounded-xl border px-4 text-sm font-semibold leading-10 transition", tab === t.id ? "border-ink bg-ink text-white" : "border-line-strong bg-white text-muted hover:text-ink")}>
              {t.label}
            </Link>
          ))}
        </nav>
        {tab === "negocio" ? <BusinessSettings business={business} canEdit={can.manageBusiness(role)} /> : null}
        {tab === "equipo" ? <TeamSettings members={s.members} meId={user.id} canManage={can.manageTeam(role)} /> : null}
        {tab === "categorias" ? <CategorySettings categories={s.categories} canEdit={can.manageCatalog(role)} /> : null}
        {tab === "recurrentes" ? <RecurringSettings items={recurring} categories={s.categories} canEdit={can.manageCatalog(role)} /> : null}
        {tab === "cuenta" ? <AccountSettings user={user} /> : null}
        {tab === "negocios" ? <BusinessesSettings /> : null}
      </div>
    </>
  );
}
