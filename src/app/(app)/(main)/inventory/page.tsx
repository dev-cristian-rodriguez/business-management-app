import { AlertTriangle, Boxes, Download, Plus, Tag, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { InventoryView } from "@/components/inventoryView";
import { MainHeader } from "@/components/shell/mainHeader";
import { buttonClass, Card } from "@/components/ui/core";
import { StatCard } from "@/components/ui/stat";
import { can } from "@/lib/catalog";
import { getFmt } from "@/i18n/server";
import { requirePage } from "@/server/auth";
import { getInventory, getInventorySaleValue, INVENTORY_PAGE, type InventorySort } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("inventory");
  return { title: t("meta.title") };
}

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    filter?: string;
    q?: string;
    sort?: string;
    limit?: string;
  }>;
}) {
  const sp = await searchParams;
  const { business, role } = await requirePage();
  const sort: InventorySort = sp.sort === "stock" || sp.sort === "price" || sp.sort === "recent" ? sp.sort : "name";
  const q = (sp.q ?? "").trim().slice(0, 80);
  const limit = Math.min(5000, Math.max(INVENTORY_PAGE, Number(sp.limit) || INVENTORY_PAGE));
  const canEdit = can.manageCatalog(role);
  const [t, fmt, inv, saleValue] = await Promise.all([
    getTranslations("inventory"),
    getFmt(),
    getInventory(business.id, { low: sp.filter === "low", q, sort, limit }),
    getInventorySaleValue(business.id),
  ]);

  return (
    <>
      <MainHeader
        title={t("page.title")}
        subtitle={t("page.subtitle", { count: inv.totalRefs })}
        desktopActions={
          <>
            <a href="/api/export/inventory" download className={buttonClass("outline", "sm", "h-10 gap-2 px-3")}>
              <Download size={16} /> {t("page.export")}
            </a>
            {canEdit ? (
              <Link href="/inventory/new" className={buttonClass("primary", "sm", "h-10 gap-2 px-3.5")}>
                <Plus size={16} strokeWidth={2.5} /> {t("page.newProduct")}
              </Link>
            ) : null}
          </>
        }
      />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0 md:pt-0">
        {/* Mobile: the two summary cards, as before. */}
        <div className="grid grid-cols-2 gap-3 md:hidden">
          <Card className="p-4">
            <p className="text-[14px] text-ink-soft">{t("page.totalRefs")}</p>
            <p className="mt-1 text-[26px] font-bold tnum">{inv.totalRefs}</p>
          </Card>
          <Card className="p-4">
            <p className="text-[14px] text-ink-soft">{t("page.totalCost")}</p>
            <p className="mt-1 text-[26px] font-bold tnum">{fmt.cop(inv.totalCost)}</p>
          </Card>
        </div>
        {/* Desktop: KPI row. */}
        <div className="hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-4">
          <StatCard label={t("page.totalRefs")} value={fmt.group(inv.totalRefs)} icon={Boxes} tone="info" />
          <StatCard label={t("page.totalCost")} value={fmt.cop(inv.totalCost)} icon={Wallet} tone="violet" hint={t("page.costHint")} />
          <StatCard label={t("page.saleValue")} value={fmt.cop(saleValue)} icon={Tag} tone="income" hint={t("page.saleHint")} />
          <StatCard
            label={t("page.lowCount")}
            value={fmt.group(inv.lowCount)}
            icon={AlertTriangle}
            tone={inv.lowCount ? "expense" : "neutral"}
            valueClass={inv.lowCount ? "text-expense" : undefined}
            hint={t("page.lowHint")}
          />
        </div>
        <InventoryView
          key={`${sp.filter}-${sort}`}
          products={inv.products}
          hasMore={inv.hasMore}
          matching={inv.matching}
          limit={limit}
          lowOnly={sp.filter === "low"}
          sort={sort}
          q={q}
          canEdit={canEdit}
        />
      </div>
    </>
  );
}
