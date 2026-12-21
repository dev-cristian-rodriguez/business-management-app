import { AlertCircle, ArrowDownLeft, ArrowUpRight, ChevronRight, HandCoins, Package, ShoppingBag, Wallet } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { DueRecurring } from "@/components/dueRecurring";
import { ProductThumb } from "@/components/productThumb";
import { TransactionTable } from "@/components/transactionList";
import { DualBarChart, Donut, type DualPoint } from "@/components/ui/charts";
import { cn } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/emptyState";
import { percentChange, StatCard } from "@/components/ui/stat";
import { TableCard } from "@/components/ui/table";
import { getFmt } from "@/i18n/server";
import type { Dashboard, getHome, RecurringRow } from "@/server/queries";

type Home = Awaited<ReturnType<typeof getHome>>;

/** Card shell used by the dashboard panels: title row with an optional link, then content. */
function Panel({ title, icon, action, children, className }: { title: string; icon?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-2xl border border-line bg-card shadow-card", className)}>
      <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold">
          {icon}
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

const linkCls = "inline-flex items-center gap-0.5 text-sm font-medium text-info hover:underline";

/**
 * Home from `md` up: KPIs with deltas, income/expense chart and payment methods (left), money
 * owed, stock alerts and due recurring expenses (right), then recent activity full width.
 */
export async function DesktopDashboard({ home, dash, due, canSkip, today }: { home: Home; dash: Dashboard; due: RecurringRow[]; canSkip: boolean; today: string }) {
  const [t, tc, tcat, fmt] = await Promise.all([getTranslations("home"), getTranslations("common"), getTranslations("catalog"), getFmt()]);
  const cur = dash.current;
  const prev = dash.previous;
  const balance = cur.income - cur.expense;
  const vs = t("dashboard.vsPrevious", { days: dash.range });

  const points: DualPoint[] = dash.series.map((s) => {
    const label = dash.range === 7 ? fmt.weekday(s.end) : dash.range === 30 ? String(Number(s.end.slice(8))) : fmt.dayMonth(s.end);
    const title = s.start === s.end ? `${fmt.weekday(s.end)}, ${fmt.dayMonthLong(s.end)}` : `${fmt.dayMonth(s.start)} – ${fmt.dayMonth(s.end)}`;
    return { label, title, income: s.income, expense: s.expense, highlight: s.end === today };
  });

  return (
    <div className="hidden flex-col gap-6 pb-4 md:flex">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatCard label={t("dashboard.kpi.income")} value={fmt.cop(cur.income)} icon={ArrowUpRight} tone="income" delta={percentChange(cur.income, prev.income)} deltaLabel={vs} />
        <StatCard label={t("dashboard.kpi.expense")} value={fmt.cop(cur.expense)} icon={ArrowDownLeft} tone="expense" goodWhen="down" delta={percentChange(cur.expense, prev.expense)} deltaLabel={vs} />
        <StatCard
          label={t("dashboard.kpi.balance")}
          value={fmt.cop(balance)}
          icon={Wallet}
          tone="info"
          valueClass={balance < 0 ? "text-expense" : undefined}
          delta={percentChange(balance, prev.income - prev.expense)}
          deltaLabel={vs}
        />
        <StatCard label={t("dashboard.kpi.sales")} value={fmt.group(cur.sales)} icon={ShoppingBag} tone="violet" delta={percentChange(cur.sales, prev.sales)} deltaLabel={vs} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <div className="flex min-w-0 flex-col gap-6 xl:col-span-2">
          <Panel
            title={t("dashboard.chart.title")}
            action={
              <Link href="/balance" className={linkCls}>
                {t("dashboard.chart.details")} <ChevronRight size={15} />
              </Link>
            }
          >
            <p className="-mt-1 px-5 text-xs text-muted">{t("dashboard.chart.subtitle", { days: dash.range })}</p>
            <div className="px-3 pb-4 pt-2">
              <DualBarChart data={points} height={260} incomeLabel={t("today.income")} expenseLabel={t("today.expense")} />
            </div>
          </Panel>

          {dash.methods.length ? (
            <Panel title={t("dashboard.methods.title")}>
              <div className="px-6 pb-5 pt-2">
                <Donut size={156} centerLabel={t("dashboard.methods.total")} slices={dash.methods.map((m) => ({ label: tcat(`method.${m.method}`), value: m.total }))} className="sm:gap-10" />
              </div>
            </Panel>
          ) : null}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-1">
            {(["receivable", "payable"] as const).map((k) => {
              const d = home[k];
              return (
                <Link key={k} href={`/debts?tab=${k}`} className="group flex items-center gap-4 rounded-2xl border border-line bg-card p-4 shadow-card transition hover:border-line-strong hover:shadow-elevated">
                  <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", k === "receivable" ? "bg-income-soft text-income" : "bg-expense-soft text-expense")}>
                    <HandCoins size={20} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-muted">{t(k)}</span>
                    <span className={cn("block text-xl font-bold tnum", k === "receivable" ? "text-income" : "text-expense")}>{fmt.cop(d.total)}</span>
                    <span className="block text-xs text-subtle">{t("pendingDebts", { count: d.count })}</span>
                  </span>
                  <ChevronRight size={18} className="shrink-0 text-subtle transition group-hover:translate-x-0.5 group-hover:text-ink" />
                </Link>
              );
            })}
          </div>

          <Panel
            title={t("lowStock.title")}
            icon={<AlertCircle size={17} className={home.lowStock.length ? "text-expense" : "text-subtle"} />}
            action={
              home.lowStock.length ? (
                <Link href="/inventory?filter=low" className={linkCls}>
                  {t("lowStock.seeAll")}
                </Link>
              ) : null
            }
          >
            {home.lowStock.length ? (
              <ul className="px-2 pb-2">
                {home.lowStock.map((p) => (
                  <li key={p.id}>
                    <Link href={`/inventory/${p.id}/history`} className="flex items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-surface">
                      <ProductThumb imageId={p.imageId} icon={p.icon} name={p.name} category={p.category} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{p.name}</span>
                        <span className="block text-xs text-muted tnum">{t("dashboard.lowStock.threshold", { qty: fmt.qty(p.lowStockThreshold) })}</span>
                      </span>
                      <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold tnum", p.stockQty <= 0 ? "bg-expense-soft text-expense" : "bg-warn-soft text-warn")}>
                        {p.stockQty <= 0 ? t("lowStock.outOfStock") : t("lowStock.left", { qty: fmt.qty(p.stockQty) })}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="flex items-center gap-2 px-5 pb-5 pt-1 text-sm text-muted">
                <Package size={16} className="text-income" /> {t("dashboard.lowStock.allGood")}
              </p>
            )}
          </Panel>

          <DueRecurring items={due} canSkip={canSkip} variant="card" />
        </div>
      </div>

      <TableCard
        title={t("recent.title")}
        actions={
          <Link href="/balance" className={linkCls}>
            {tc("seeAll")} <ChevronRight size={15} />
          </Link>
        }
      >
        {home.recent.length ? (
          <TransactionTable items={home.recent} />
        ) : (
          <EmptyState compact title={t("recent.emptyTitle")} message={home.productCount === 0 ? t("recent.emptyNoProducts") : t("recent.empty")} />
        )}
      </TableCard>
    </div>
  );
}
