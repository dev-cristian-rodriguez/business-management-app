import { ArrowDownRight, ArrowUpRight, History, Pencil, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { marginPct, stockStatus } from "@/components/inventory/stock";
import { StatusPillStatic } from "@/components/inventory/statusPill";
import { ProductThumb } from "@/components/productThumb";
import { buttonClass, Card, cn, FlowHeader } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/emptyState";
import { can } from "@/lib/catalog";
import { getFmt } from "@/i18n/server";
import { requirePage } from "@/server/auth";
import { getProductHistory } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("inventory");
  return { title: t("meta.product") };
}

/** Product sheet (all roles): prices, stock, recent movements. Cost and margin only for managers. */
export default async function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { business, role } = await requirePage();
  const data = await getProductHistory(business.id, id);
  if (!data) notFound();
  const { product: p, movements } = data;
  const manager = can.manageCatalog(role);
  const [t, tc, fmt] = await Promise.all([getTranslations("inventory"), getTranslations("catalog"), getFmt()]);
  const unitShort = tc(`unitShort.${p.unit}`);
  const status = stockStatus(p);
  const margin = marginPct(p);
  const facts: [string, string][] = [
    [t("detail.price"), fmt.cop(p.salePrice)],
    ...(manager
      ? ([
          [t("detail.cost"), fmt.cop(p.costPrice)],
          [t("detail.margin"), margin === null ? "—" : `${margin}%`],
        ] as [string, string][])
      : []),
    [t("detail.category"), p.category || t("table.noCategory")],
    [t("detail.unit"), tc(`unit.${p.unit}`)],
    [t("detail.code"), p.sku ?? "—"],
    ...(p.trackStock ? ([[t("detail.lowAlert"), fmt.qty(p.lowStockThreshold)]] as [string, string][]) : []),
  ];

  return (
    <>
      <FlowHeader title={p.name} back="/inventory" />
      <div className="space-y-4 px-4 pb-8 pt-4 md:space-y-6 md:px-0">
        <Card className="flex flex-wrap items-center gap-4 p-4 md:p-6">
          <ProductThumb imageId={p.imageId} icon={p.icon} name={p.name} category={p.category} size="lg" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xl font-bold">{p.name}</p>
            <p className="mt-0.5 text-lg text-ink-soft tnum">
              {fmt.cop(p.salePrice)}
              {p.unit !== "UNIT" && p.unit !== "SERVICE" ? ` / ${unitShort}` : ""}
            </p>
            <div className="mt-2">
              <StatusPillStatic status={status} label={t(`status.${status}`)} />
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted">{t("history.available")}</p>
            <p className="text-3xl font-bold tnum">{p.trackStock ? fmt.qty(p.stockQty) : "—"}</p>
          </div>
          {manager ? (
            <div className="flex w-full gap-2 md:w-auto">
              <Link href={`/inventory/${p.id}/edit`} className={buttonClass("primary", "sm", "h-10 flex-1 gap-2 px-3.5 md:flex-none")}>
                <Pencil size={15} /> {t("detail.editProduct")}
              </Link>
            </div>
          ) : null}
        </Card>

        {p.description ? <p className="px-1 text-[15px] text-ink-soft">{p.description}</p> : null}

        <dl className="grid overflow-hidden rounded-2xl border border-line bg-card text-sm shadow-card sm:grid-cols-2 lg:grid-cols-3">
          {facts.map(([k, v]) => (
            <div key={k} className="flex items-center justify-between gap-4 border-b border-line/70 px-4 py-3 sm:border-r">
              <dt className="text-muted">{k}</dt>
              <dd className="truncate font-semibold tnum">{v}</dd>
            </div>
          ))}
        </dl>

        <Card className="overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 md:px-5">
            <h2 className="text-[15px] font-semibold">{t("detail.recentMovements")}</h2>
            <Link href={`/inventory/${p.id}/history`} className="flex items-center gap-1.5 text-sm font-semibold text-info hover:underline">
              <History size={15} /> {t("detail.seeHistory")}
            </Link>
          </div>
          {movements.length === 0 ? <EmptyState compact title={t("history.emptyTitle")} message={t("history.emptyBody")} /> : null}
          <ul className="divide-y divide-line/70">
            {movements.slice(0, 8).map((m) => {
              const up = m.quantity > 0;
              const Icon = m.type === "ADJUSTMENT" ? SlidersHorizontal : up ? ArrowUpRight : ArrowDownRight;
              return (
                <li key={m.id} className="flex items-center gap-3 px-4 py-3 md:px-5">
                  <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", up ? "bg-income-soft text-income" : "bg-expense-soft text-expense")}>
                    <Icon size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {tc(`movement.${m.type}`)}
                      {m.transaction ? <span className="font-normal text-muted"> · #{m.transaction.number}</span> : null}
                    </p>
                    <p className="truncate text-sm text-muted">
                      {fmt.shortDateTime(m.createdAt)}
                      {m.user ? ` · ${m.user.name}` : ""}
                    </p>
                  </div>
                  <p className={cn("font-bold tnum", up ? "text-income" : "text-expense")}>
                    {up ? "+" : ""}
                    {t("qtyUnit", {
                      qty: fmt.qty(m.quantity),
                      unit: unitShort,
                    })}
                  </p>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}
