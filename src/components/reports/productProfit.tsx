import { ArrowDown, ArrowUpDown, Download } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { getFmt } from "@/i18n/server";
import type { ProductProfit as Row, ProductSort } from "@/server/queries/reports";
import { cn } from "../ui/core";
import { EmptyState } from "../ui/emptyState";
import { ReportCard } from "./reportCard";

/**
 * Profit per product table. Sorting is a plain link (server-rendered); employees don't see
 * cost, profit or margin (same rule as the inventory: `can.manageCatalog`).
 */
export async function ProductProfitTable({ rows, sort, showCost, sortHref, csvHref }: { rows: Row[]; sort: ProductSort; showCost: boolean; sortHref: (s: ProductSort) => string; csvHref: string }) {
  const [t, tc, fmt] = await Promise.all([getTranslations("reports"), getTranslations("catalog"), getFmt()]);
  const head = (label: string, key?: ProductSort) =>
    key ? (
      <Link href={sortHref(key)} replace scroll={false} className={cn("inline-flex items-center gap-1 hover:text-ink", sort === key ? "text-ink" : "")} aria-current={sort === key ? "true" : undefined}>
        {label}
        {sort === key ? <ArrowDown size={13} /> : <ArrowUpDown size={13} className="hidden opacity-40 md:inline" />}
      </Link>
    ) : (
      label
    );
  const totals = rows.reduce((s, r) => ({ revenue: s.revenue + r.revenue, cost: s.cost + r.cost, profit: s.profit + r.profit }), { revenue: 0, cost: 0, profit: 0 });

  return (
    <ReportCard
      title={showCost ? t("products.title") : t("products.titleNoCost")}
      subtitle={t("products.subtitle")}
      action={
        rows.length ? (
          <a href={csvHref} download className="flex shrink-0 items-center gap-1.5 text-[14px] font-medium underline underline-offset-4 hover:text-ink-soft">
            <Download size={15} /> {t("products.csv")}
          </a>
        ) : null
      }
    >
      {rows.length === 0 ? (
        <EmptyState compact title={t("products.emptyTitle")} message={t("products.emptyMessage")} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[560px] text-[14px]">
            <thead>
              <tr className="border-b border-line text-left text-[12px] font-semibold uppercase tracking-wide text-muted md:bg-surface/60">
                <th className="px-5 py-2.5">{t("products.col.product")}</th>
                <th className="px-3 py-2.5 text-right">{head(t("products.col.units"), "units")}</th>
                <th className="px-3 py-2.5 text-right">{head(t("products.col.revenue"), "revenue")}</th>
                {showCost ? (
                  <>
                    <th className="px-3 py-2.5 text-right">{t("products.col.cost")}</th>
                    <th className="px-3 py-2.5 text-right">{head(t("products.col.profit"), "profit")}</th>
                    <th className="px-5 py-2.5 text-right">{t("products.col.margin")}</th>
                  </>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-line/70">
              {rows.map((r) => (
                <tr key={r.key} className="hover:bg-surface/60">
                  <td className="max-w-[220px] px-5 py-2.5">
                    {r.productId ? (
                      <Link href={`/inventory/${r.productId}/history`} className="block truncate font-semibold hover:underline">
                        {r.name}
                      </Link>
                    ) : (
                      <span className="block truncate font-semibold">{r.name}</span>
                    )}
                    <span className="text-xs text-subtle">{t("products.salesCount", { count: r.sales })}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right tnum">
                    {fmt.qty(r.units)} <span className="text-subtle">{tc(`unitShort.${r.unit}`)}</span>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-medium tnum">{fmt.cop(r.revenue)}</td>
                  {showCost ? (
                    <>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right text-muted tnum">{fmt.cop(r.cost)}</td>
                      <td className={cn("whitespace-nowrap px-3 py-2.5 text-right font-bold tnum", r.profit < 0 ? "text-expense" : "text-income")}>{fmt.cop(r.profit)}</td>
                      <td className="whitespace-nowrap px-5 py-2.5 text-right tnum">{r.margin === null ? "—" : `${fmt.qty(r.margin)}%`}</td>
                    </>
                  ) : null}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-line font-bold">
                <td className="px-5 py-3">{t("products.total")}</td>
                <td />
                <td className="whitespace-nowrap px-3 py-3 text-right tnum">{fmt.cop(totals.revenue)}</td>
                {showCost ? (
                  <>
                    <td className="whitespace-nowrap px-3 py-3 text-right tnum">{fmt.cop(totals.cost)}</td>
                    <td className={cn("whitespace-nowrap px-3 py-3 text-right tnum", totals.profit < 0 ? "text-expense" : "text-income")}>{fmt.cop(totals.profit)}</td>
                    <td className="whitespace-nowrap px-5 py-3 text-right tnum">{totals.revenue > 0 ? `${fmt.qty(Math.round((totals.profit / totals.revenue) * 1000) / 10)}%` : "—"}</td>
                  </>
                ) : null}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </ReportCard>
  );
}
