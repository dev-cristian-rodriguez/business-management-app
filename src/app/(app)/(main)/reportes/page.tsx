import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PeriodBar } from "@/components/period-bar";
import { BarChart } from "@/components/reports/bar-chart";
import { Comparison } from "@/components/reports/comparison";
import { ProductProfitTable } from "@/components/reports/product-profit";
import { BestSellers, TopCustomers } from "@/components/reports/rankings";
import { ReportCard } from "@/components/reports/report-card";
import { MainHeader } from "@/components/shell/main-header";
import { EmptyState } from "@/components/ui/empty-state";
import { getFmt } from "@/i18n/server";
import { can } from "@/lib/catalog";
import { addDays, one } from "@/lib/dates";
import { resolvePeriod } from "@/lib/period";
import { requirePage } from "@/server/auth";
import { getReports, isProductSort, type ProductSort } from "@/server/queries/reports";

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
  const raw = one(sp.orden);
  // Employees can't sort by profit (they don't see it).
  const sort: ProductSort = isProductSort(raw) && (showCost || raw !== "profit") ? raw : showCost ? "profit" : "revenue";
  const [t, fmt, data] = await Promise.all([getTranslations("reports"), getFmt(), getReports(business.id, period, from, to, sort)]);

  const keep: Record<string, string> = period === "rango" ? { periodo: "rango", desde: from, hasta: to } : { periodo: period, fecha: anchor };
  const sortHref = (s: ProductSort) => `/reportes?${new URLSearchParams({ ...keep, orden: s }).toString()}`;
  const csvHref = `/api/export/reports?${new URLSearchParams({ from, to, orden: sort }).toString()}`;

  const bar = (label: string, b: { count: number; total: number }) => ({ label, value: b.total, title: t("time.barTitle", { label, amount: fmt.cop(b.total), count: b.count }) });
  const weekdayBars = data.weekdays.map((b, i) => bar(fmt.weekday(addDays(MONDAY, i)), b));
  const hourBars = data.hours.map((b) => bar(String(b.slot).padStart(2, "0"), b));
  const hasSales = data.weekdays.some((b) => b.count > 0);
  const peakDay = hasSales ? data.weekdays.reduce((a, b) => (b.total > a.total ? b : a)) : null;
  const peakHour = hasSales ? data.hours.reduce((a, b) => (b.total > a.total ? b : a)) : null;

  return (
    <>
      <MainHeader title={t("title")}>
        <PeriodBar basePath="/reportes" period={period} anchor={anchor} from={from} to={to} today={today} extra={{ orden: sort }} />
      </MainHeader>

      <div className="flex flex-1 flex-col gap-4 px-4 pb-6 pt-4 md:px-0">
        <Comparison current={data.current} previous={data.previous} prev={data.prev} />

        <ProductProfitTable rows={data.products} sort={sort} showCost={showCost} sortHref={sortHref} csvHref={csvHref} />

        <BestSellers byUnits={data.topByUnits} byRevenue={data.topByRevenue} />

        <div className="grid gap-4 lg:grid-cols-2">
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

        <TopCustomers rows={data.customers} />
      </div>
    </>
  );
}
