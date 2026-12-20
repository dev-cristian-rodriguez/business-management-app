import { ArrowDownLeft, ArrowUpRight, Receipt, ShoppingBag, TrendingUp } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getFmt } from "@/i18n/server";
import type { PeriodTotals } from "@/server/queries/reports";
import { pctChange } from "@/server/queries/reports";
import { cn } from "../ui/core";
import { StatCard } from "../ui/stat";
import { ReportCard } from "./reportCard";

type Metric = { key: keyof PeriodTotals; money: boolean; /** true when going up is bad news (expenses). */ inverse?: boolean };
const METRICS: Metric[] = [
  { key: "income", money: true },
  { key: "expenses", money: true, inverse: true },
  { key: "profit", money: true },
  { key: "sales", money: false },
  { key: "avgTicket", money: true },
];

/** This period vs the previous one, with ▲▼ % change per metric. */
export async function Comparison({ current, previous, prev }: { current: PeriodTotals; previous: PeriodTotals; prev: { from: string; to: string } }) {
  const [t, fmt] = await Promise.all([getTranslations("reports"), getFmt()]);
  return (
    <ReportCard title={t("comparison.title")} subtitle={t("comparison.vs", { from: fmt.date(prev.from), to: fmt.date(prev.to) })}>
      <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3 lg:grid-cols-5">
        {METRICS.map((m, i) => {
          const now = current[m.key];
          const before = previous[m.key];
          const pct = pctChange(now, before);
          const good = pct === null || pct === 0 ? null : (pct > 0) !== !!m.inverse;
          const show = (v: number) => (m.money ? fmt.cop(v) : fmt.group(v));
          return (
            <div key={m.key} className={cn("bg-card px-5 py-4", i === METRICS.length - 1 && "col-span-2 lg:col-span-1")}>
              <p className="text-sm text-muted">{t(`comparison.metric.${m.key}`)}</p>
              <p className={cn("mt-1 text-[20px] font-bold tnum", m.key === "profit" && now < 0 && "text-expense")}>{show(now)}</p>
              <p className={cn("mt-0.5 text-sm font-semibold tnum", good === null ? "text-subtle" : good ? "text-income" : "text-expense")}>
                {pct === null ? t("comparison.new") : pct === 0 ? t("comparison.same") : `${pct > 0 ? "▲" : "▼"} ${fmt.qty(Math.abs(pct))}%`}
              </p>
              <p className="text-xs text-subtle tnum">{t("comparison.before", { value: show(before) })}</p>
            </div>
          );
        })}
      </div>
      <p className="border-t border-line px-5 py-2.5 text-xs text-subtle">{t("comparison.hint")}</p>
    </ReportCard>
  );
}

const ICONS = { income: ArrowUpRight, expenses: ArrowDownLeft, profit: TrendingUp, sales: ShoppingBag, avgTicket: Receipt } as const;
const TONES = { income: "income", expenses: "expense", profit: "info", sales: "violet", avgTicket: "warn" } as const;

/** Desktop version: one KPI card per metric with the % change against the previous period. */
export async function ComparisonStats({ current, previous, prev }: { current: PeriodTotals; previous: PeriodTotals; prev: { from: string; to: string } }) {
  const [t, fmt] = await Promise.all([getTranslations("reports"), getFmt()]);
  const vs = t("desktop.vsPrevious", { from: fmt.dayMonth(prev.from), to: fmt.dayMonth(prev.to) });
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
      {METRICS.map((m) => {
        const now = current[m.key];
        const show = (v: number) => (m.money ? fmt.cop(v) : fmt.group(v));
        return (
          <StatCard
            key={m.key}
            label={t(`comparison.metric.${m.key}`)}
            value={show(now)}
            icon={ICONS[m.key]}
            tone={TONES[m.key]}
            valueClass={m.key === "profit" && now < 0 ? "text-expense" : undefined}
            delta={pctChange(now, previous[m.key])}
            deltaLabel={vs}
            goodWhen={m.inverse ? "down" : "up"}
            hint={pctChange(now, previous[m.key]) === null ? t("comparison.before", { value: show(previous[m.key]) }) : undefined}
          />
        );
      })}
    </div>
  );
}
