import { ArrowDownLeft, ArrowUpRight, ChevronRight, Download, PieChart, Scale } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PeriodBar } from "@/components/periodBar";
import { MainHeader } from "@/components/shell/mainHeader";
import { QuickActions } from "@/components/shell/quickActions";
import { trendPoints } from "@/components/balance/trendPoints";
import { TransactionList, TransactionTable } from "@/components/transactionList";
import { DualBarChart, Donut } from "@/components/ui/charts";
import { buttonClass, Card, cn } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/emptyState";
import { percentChange, StatCard } from "@/components/ui/stat";
import { TableCard } from "@/components/ui/table";
import { one } from "@/lib/dates";
import { getFmt } from "@/i18n/server";
import { resolvePeriod } from "@/lib/period";
import { requirePage } from "@/server/auth";
import { BALANCE_PAGE, getBalanceList, getBalanceTotals, getBalanceTrend, getIncomeByMethod, trendWindow } from "@/server/queries";
import { previousRange } from "@/server/queries/reports";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("balance");
  return { title: t("title") };
}

export default async function BalancePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { business } = await requirePage();
  const [t, tc, fmt] = await Promise.all([getTranslations("balance"), getTranslations("catalog"), getFmt()]);
  const { period, anchor, from, to, today } = resolvePeriod(sp);
  const tab = one(sp.tab) === "expenses" ? "expenses" : "income";
  const limit = Math.min(2000, Math.max(BALANCE_PAGE, Number(one(sp.limit)) || BALANCE_PAGE));
  const prev = previousRange(period, from, to);
  const win = trendWindow(period, from, to);
  const [data, page, before, trend, methods] = await Promise.all([
    getBalanceTotals(business.id, from, to),
    getBalanceList(business.id, from, to, tab === "income" ? "INCOME" : "EXPENSE", limit),
    getBalanceTotals(business.id, prev.from, prev.to),
    getBalanceTrend(business.id, win.from, win.to, win.grain),
    getIncomeByMethod(business.id, from, to),
  ]);
  const points = trendPoints(trend, win.grain, fmt, period === "day" ? anchor : today);
  const vs = t("desktop.vsPrevious");
  const exportHref = `/api/export/balance?from=${from}&to=${to}`;
  const list = page.items;
  const keep: Record<string, string> = period === "range" ? { period: "range", from: from, to: to } : { period: period, date: anchor };
  const qs = (p: Record<string, string>) => new URLSearchParams({ ...keep, tab, ...p }).toString();

  return (
    <>
      <MainHeader
        title={t("title")}
        subtitle={t("period.range", { from: fmt.date(from), to: fmt.date(to) })}
        desktopActions={
          <div className="flex items-center gap-2">
            <a href={exportHref} download className={buttonClass("ghost", "sm", "border border-line-strong bg-card shadow-card")}>
              <Download size={16} /> {t("desktop.export")}
            </a>
            <Link href={`/balance/summary?${qs({})}`} className={buttonClass("primary", "sm")}>
              <PieChart size={16} /> {t("desktop.summary")}
            </Link>
          </div>
        }
      >
        <PeriodBar basePath="/balance" period={period} anchor={anchor} from={from} to={to} today={today} extra={{ tab }} />
      </MainHeader>

      {/* Desktop: KPIs with deltas, trend + payment methods, then the table. */}
      <div className="hidden flex-col gap-5 pt-4 md:flex">
        <div className="grid grid-cols-3 gap-4">
          <StatCard label={t("income")} value={fmt.cop(data.totalIncome)} icon={ArrowUpRight} tone="income" delta={percentChange(data.totalIncome, before.totalIncome)} deltaLabel={vs} />
          <StatCard label={t("expense")} value={fmt.cop(data.totalExpense)} icon={ArrowDownLeft} tone="expense" delta={percentChange(data.totalExpense, before.totalExpense)} deltaLabel={vs} goodWhen="down" />
          <StatCard
            label={t("balance")}
            value={fmt.cop(data.balance)}
            icon={Scale}
            tone={data.balance < 0 ? "expense" : "brand"}
            valueClass={data.balance < 0 ? "text-expense" : "text-income"}
            delta={percentChange(data.balance, before.balance)}
            deltaLabel={vs}
          />
        </div>

        <div className="grid gap-4 xl:grid-cols-3">
          <Card className="p-5 xl:col-span-2">
            <h2 className="text-[15px] font-semibold">{t("desktop.trendTitle")}</h2>
            <p className="mb-3 text-sm text-muted">{win.grain === "day" ? t("desktop.trendDaily") : t("desktop.trendMonthly")}</p>
            <DualBarChart data={points} incomeLabel={t("income")} expenseLabel={t("expense")} height={260} />
          </Card>
          <Card className="p-5">
            <h2 className="text-[15px] font-semibold">{t("desktop.methodTitle")}</h2>
            <p className="mb-5 text-sm text-muted">{t("desktop.methodSubtitle")}</p>
            {methods.length ? (
              <Donut slices={methods.map((m) => ({ label: tc(`method.${m.method}`), value: m.amount }))} centerLabel={t("desktop.methodCenter")} className="xl:flex-col xl:items-stretch 2xl:flex-row 2xl:items-center" />
            ) : (
              <EmptyState compact title={t("desktop.methodEmpty")} />
            )}
          </Card>
        </div>

        <TableCard
          title={
            <div role="tablist" className="inline-flex rounded-xl bg-surface p-1">
              {(["income", "expenses"] as const).map((k) => (
                <Link
                  key={k}
                  role="tab"
                  aria-selected={tab === k}
                  href={`/balance?${qs({ tab: k })}`}
                  replace
                  scroll={false}
                  className={cn("rounded-lg px-4 py-1.5 text-sm font-semibold transition", tab === k ? "bg-card text-ink shadow-card" : "text-muted hover:text-ink")}
                >
                  {t(k === "income" ? "desktop.incomeTab" : "desktop.expenseTab")}
                </Link>
              ))}
            </div>
          }
          actions={<span className="text-sm text-muted tnum">{t("desktop.shownOf", { shown: fmt.group(list.length), total: fmt.group(page.count) })}</span>}
          footer={
            list.length ? (
              <div className="flex items-center justify-between gap-4">
                {page.hasMore ? (
                  <Link href={`/balance?${qs({ limit: String(limit + 100) })}`} scroll={false} replace className="font-semibold text-ink underline-offset-4 hover:underline">
                    {t("loadMore")}
                  </Link>
                ) : (
                  <span />
                )}
                <span className="text-muted">
                  {t("desktop.paidTotal")}{" "}
                  <span className={cn("ml-2 text-base font-bold tnum", tab === "income" ? "text-income" : "text-ink")}>
                    {tab === "income" ? fmt.cop(data.totalIncome) : fmt.cop(-data.totalExpense)}
                  </span>
                </span>
              </div>
            ) : null
          }
        >
          {list.length ? (
            <TransactionTable items={list} />
          ) : (
            <EmptyState
              title={tab === "income" ? t("empty.incomeTitle") : t("empty.expenseTitle")}
              message={tab === "income" ? t("empty.incomeMessage") : t("empty.expenseMessage")}
            />
          )}
        </TableCard>
      </div>

      {/* Mobile (unchanged). */}
      <div className="flex flex-1 flex-col px-4 pt-4 md:hidden">
        <Card className="px-5 py-1">
          <div className="flex items-center justify-between border-b border-line py-4">
            <span className="text-[17px] text-ink-soft">{t("balance")}</span>
            <span className={cn("text-[22px] font-bold tnum", data.balance < 0 ? "text-expense" : "text-income")}>{fmt.cop(data.balance)}</span>
          </div>
          <div className="grid grid-cols-2 divide-x divide-line border-b border-line py-4">
            <div className="pr-4">
              <p className="flex items-center gap-2 text-[15px] text-ink-soft">
                <ArrowUpRight size={18} className="text-income" /> {t("income")}
              </p>
              <p className="mt-1.5 text-[20px] font-bold tnum">{fmt.cop(data.totalIncome)}</p>
            </div>
            <div className="pl-5">
              <p className="flex items-center gap-2 text-[15px] text-ink-soft">
                <ArrowDownLeft size={18} className="text-expense" /> {t("expense")}
              </p>
              <p className="mt-1.5 text-[20px] font-bold tnum">{fmt.cop(-data.totalExpense)}</p>
            </div>
          </div>
          <div className="flex items-center justify-between py-4 text-[16px]">
            <a href={exportHref} download className="font-medium underline underline-offset-4 hover:text-ink-soft">
              {t("downloadReports")}
            </a>
            <Link href={`/balance/summary?${qs({})}`} className="flex items-center gap-1 font-medium text-info underline underline-offset-4">
              {t("seeBalance")} <ChevronRight size={18} />
            </Link>
          </div>
        </Card>

        <div role="tablist" className="-mx-4 mt-4 grid grid-cols-2 border-b border-line md:mx-0">
          {(["income", "expenses"] as const).map((k) => (
            <Link
              key={k}
              role="tab"
              aria-selected={tab === k}
              href={`/balance?${qs({ tab: k })}`}
              replace
              scroll={false}
              className={cn("relative py-3.5 text-center text-[17px] font-semibold transition", tab === k ? "text-ink" : "text-subtle hover:text-muted")}
            >
              {t(k === "income" ? "income" : "expense")}
              {tab === k ? <span className="absolute inset-x-4 -bottom-px h-[3px] rounded-full bg-inverse" /> : null}
            </Link>
          ))}
        </div>

        <div className="-mx-4 md:mx-0 md:mt-3 md:overflow-hidden md:rounded-2xl md:border md:border-line md:bg-card">
          {list.length ? (
            <>
              <TransactionList items={list} />
              {page.hasMore ? (
                <div className="flex flex-col items-center gap-1 border-t border-line bg-card py-4">
                  <Link href={`/balance?${qs({ limit: String(limit + 100) })}`} scroll={false} replace className="rounded-xl border border-line-strong px-5 py-2.5 text-sm font-semibold transition hover:bg-surface">
                    {t("loadMore")}
                  </Link>
                  <span className="text-xs text-subtle">
                    {t("showing", { shown: fmt.group(list.length), total: fmt.group(page.count) })}
                  </span>
                </div>
              ) : null}
            </>
          ) : (
            <EmptyState
              title={tab === "income" ? t("empty.incomeTitle") : t("empty.expenseTitle")}
              message={tab === "income" ? t("empty.incomeMessage") : t("empty.expenseMessage")}
            />
          )}
        </div>

        <QuickActions date={period === "day" ? anchor : undefined} mobileOnly />
      </div>
    </>
  );
}
