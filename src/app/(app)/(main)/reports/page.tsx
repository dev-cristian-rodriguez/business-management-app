import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PeriodBar } from "@/components/periodBar";
import { BarChart } from "@/components/reports/barChart";
import { trendPoints } from "@/components/balance/trendPoints";
import { Comparison, ComparisonStats } from "@/components/reports/comparison";
import { ProductProfitTable } from "@/components/reports/productProfit";
import { BestSellers, TopCustomers } from "@/components/reports/rankings";
import { ReportCard } from "@/components/reports/reportCard";
import { MainHeader } from "@/components/shell/mainHeader";
import { DualBarChart } from "@/components/ui/charts";
import { EmptyState } from "@/components/ui/emptyState";
import { getFmt } from "@/i18n/server";
import { can } from "@/lib/catalog";
import { addDays, one } from "@/lib/dates";
import { resolvePeriod } from "@/lib/period";
import { requirePage } from "@/server/auth";
import { getReports, isProductSort, type ProductSort } from "@/server/queries/reports";
import { getBalanceTrend, trendWindow } from "@/server/queries/trends";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("reports");
  return { title: t("title") };
}

/** A known Monday, to label ISO weekdays 1–7 with the locale's short names. */
const MONDAY = "2024-01-01";

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { business, role } = await requirePage();
  const showCost = can.manageCatalog(role);
  const { period, anchor, from, to, today } = resolvePeriod(sp);
  const raw = one(sp.sort);
  // Employees can't sort by profit (they don't see it).
  const sort: ProductSort = isProductSort(raw) && (showCost || raw !== "profit") ? raw : showCost ? "profit" : "revenue";
  const win = trendWindow(period, from, to);
  const [t, tb, fmt, data, trend] = await Promise.all([
    getTranslations("reports"),
    getTranslations("balance"),
    getFmt(),
    getReports(business.id, period, from, to, sort),
    getBalanceTrend(business.id, win.from, win.to, win.grain),
  ]);

  const keep: Record<string, string> = period === "range" ? { period: "range", from: from, to: to } : { period: period, date: anchor };
  const sortHref = (s: ProductSort) => `/reports?${new URLSearchParams({ ...keep, sort: s }).toString()}`;
  const csvHref = `/api/export/reports?${new URLSearchParams({ from, to, sort: sort }).toString()}`;

  const bar = (label: string, b: { count: number; total: number }) => ({ label, value: b.total, title: t("time.barTitle", { label, amount: fmt.cop(b.total), count: b.count }) });
  const weekdayBars = data.weekdays.map((b, i) => bar(fmt.weekday(addDays(MONDAY, i)), b));
  const hourBars = data.hours.map((b) => bar(String(b.slot).padStart(2, "0"), b));
  const hasSales = data.weekdays.some((b) => b.count > 0);
  const peakDay = hasSales ? data.weekdays.reduce((a, b) => (b.total > a.total ? b : a)) : null;
  const peakHour = hasSales ? data.hours.reduce((a, b) => (b.total > a.total ? b : a)) : null;

  return (
    <>
      <MainHeader title={t("title")} subtitle={tb("period.range", { from: fmt.date(from), to: fmt.date(to) })}>
        <PeriodBar basePath="/reports" period={period} anchor={anchor} from={from} to={to} today={today} extra={{ sort: sort }} />
      </MainHeader>

      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-4 md:gap-5 md:px-0">
        <div className="md:hidden">
          <Comparison current={data.current} previous={data.previous} prev={data.prev} />
        </div>
        <div className="hidden md:block">
          <ComparisonStats current={data.current} previous={data.previous} prev={data.prev} />
        </div>

        <ReportCard title={t("desktop.trendTitle")} subtitle={t("desktop.trendSubtitle")} className="hidden md:block">
          <div className="px-5 pb-4 pt-3">
            <DualBarChart data={trendPoints(trend, win.grain, fmt, period === "day" ? anchor : today)} incomeLabel={tb("income")} expenseLabel={tb("expense")} height={180} />
          </div>
        </ReportCard>

        <ProductProfitTable rows={data.products} sort={sort} showCost={showCost} sortHref={sortHref} csvHref={csvHref} />

        {/* Below 2xl the two cards flow into the page column (customers last, as on mobile). */}
        <div className="contents 2xl:grid 2xl:grid-cols-5 2xl:gap-5">
          <div className="2xl:col-span-3">
            <BestSellers byUnits={data.topByUnits} byRevenue={data.topByRevenue} />
          </div>
          <div className="order-last 2xl:order-none 2xl:col-span-2">
            <TopCustomers rows={data.customers} />
          </div>
        </div>

        <div className="grid gap-4 md:gap-5 lg:grid-cols-2">
          <ReportCard
            title={t("time.weekdayTitle")}
            subtitle={peakDay ? t("time.peakDay", { day: fmt.weekday(addDays(MONDAY, peakDay.slot - 1)) }) : t("time.subtitle")}
          >
            {hasSales ? <BarChart bars={weekdayBars} /> : <EmptyState compact title={t("time.emptyTitle")} />}
          </ReportCard>
          <ReportCard
            title={t("time.hourTitle")}
            subtitle={peakHour ? t("time.peakHour", { from: String(peakHour.slot).padStart(2, "0"), to: String((peakHour.slot + 1) % 24).padStart(2, "0") }) : t("time.subtitle")}
          >
            {hasSales ? <BarChart bars={hourBars} every={3} /> : <EmptyState compact title={t("time.emptyTitle")} />}
          </ReportCard>
        </div>
      </div>
    </>
  );
}
