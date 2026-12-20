import type { DualPoint } from "@/components/ui/charts";
import type { Fmt } from "@/lib/format";
import type { TrendBucket, TrendGrain } from "@/server/queries/trends";

/**
 * Chart points for the income/expense trend: short axis labels (weekday + day for a week, the day
 * number for a month, the month for a year) and a long label for the tooltip. Long day ranges
 * label only every n-th bar so the axis stays readable.
 */
export function trendPoints(buckets: TrendBucket[], grain: TrendGrain, fmt: Fmt, highlight?: string): DualPoint[] {
  const every = grain === "day" && buckets.length > 31 ? Math.ceil(buckets.length / 16) : grain === "day" && buckets.length > 16 ? 2 : 1;
  return buckets.map((b, i) => {
    const label =
      grain === "month"
        ? fmt.month(b.key).slice(0, 3)
        : buckets.length <= 7
          ? `${fmt.weekday(b.key)} ${Number(b.key.slice(8))}`
          : i % every === 0
            ? String(Number(b.key.slice(8)))
            : "";
    const title = grain === "month" ? fmt.monthYear(b.key) : `${fmt.weekday(b.key)}, ${fmt.dayMonth(b.key)}`;
    const on = highlight ? (grain === "month" ? b.key.slice(0, 7) === highlight.slice(0, 7) : b.key === highlight) : false;
    return { label, title, income: b.income, expense: b.expense, highlight: on };
  });
}
