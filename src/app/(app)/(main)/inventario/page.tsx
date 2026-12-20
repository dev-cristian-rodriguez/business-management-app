import { Download } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { InventoryView } from "@/components/inventory-view";
import { MainHeader } from "@/components/shell/main-header";
import { Card } from "@/components/ui/core";
import { can } from "@/lib/catalog";
import { getFmt } from "@/i18n/server";
import { requirePage } from "@/server/auth";
import { getInventory, INVENTORY_PAGE, type InventorySort } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("inventory");
  return { title: t("meta.title") };
}

export default async function InventoryPage({ searchParams }: { searchParams: Promise<{ filtro?: string; q?: string; orden?: string; limite?: string }> }) {
  const sp = await searchParams;
  const { business, role } = await requirePage();
  const sort: InventorySort = sp.orden === "stock" || sp.orden === "price" || sp.orden === "recent" ? sp.orden : "name";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const limit = Math.min(5000, Math.max(INVENTORY_PAGE, Number(sp.limite) || INVENTORY_PAGE));
  const [t, fmt] = await Promise.all([getTranslations("inventory"), getFmt()]);
  const inv = await getInventory(business.id, { low: sp.filtro === "bajas", q, sort, limit });

  return (
    <>
      <MainHeader
        title={t("page.title")}
        actions={
          <a href="/api/export/inventory" download className="hidden h-10 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold shadow-card hover:border-ink/30 md:flex">
            <Download size={16} /> {t("page.export")}
          </a>
        }
      />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4">
            <p className="text-[14px] text-ink-soft">{t("page.totalRefs")}</p>
            <p className="mt-1 text-[26px] font-bold tnum">{inv.totalRefs}</p>
          </Card>
          <Card className="p-4">
            <p className="text-[14px] text-ink-soft">{t("page.totalCost")}</p>
            <p className="mt-1 text-[26px] font-bold tnum">{fmt.cop(inv.totalCost)}</p>
          </Card>
        </div>
        <InventoryView key={`${sp.filtro}-${sort}`} products={inv.products} hasMore={inv.hasMore} matching={inv.matching} limit={limit} lowOnly={sp.filtro === "bajas"} sort={sort} q={q} canEdit={can.manageCatalog(role)} />
      </div>
    </>
  );
}
