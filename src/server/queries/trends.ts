import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { addDays, addMonths, BUSINESS_TZ, dayEnd, dayStart, periodRange, type Period } from "@/lib/dates";

/**
 * Chart data for the Balance page (desktop): income and expenses (cash basis, PAID only) bucketed
 * per day or per month in the business time zone, plus income per payment method.
 */

export type TrendBucket = { key: string; income: number; expense: number };
export type TrendGrain = "day" | "month";

const LOCAL_TS = Prisma.sql`("occurredAt" AT TIME ZONE 'UTC' AT TIME ZONE ${BUSINESS_TZ})`;

/**
 * What the trend chart shows for a period: a single day is shown inside its week (so there is
 * something to compare with), a year or a range longer than ~2 months by month, the rest by day.
 */
export function trendWindow(period: Period, from: string, to: string): { from: string; to: string; grain: TrendGrain } {
  if (period === "day") return { ...periodRange("week", from), grain: "day" };
  if (period === "year") return { from, to, grain: "month" };
  const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
  return { from, to, grain: days > 62 ? "month" : "day" };
}

/** One bucket per day/month in [from, to], empty buckets included. */
export async function getBalanceTrend(businessId: string, from: string, to: string, grain: TrendGrain): Promise<TrendBucket[]> {
  const fmt = grain === "day" ? "YYYY-MM-DD" : "YYYY-MM-01";
  const rows = await prisma.$queryRaw<TrendBucket[]>`
    SELECT to_char(${LOCAL_TS}, ${fmt}) AS key,
           COALESCE(SUM(amount) FILTER (WHERE type = 'INCOME'), 0)::int AS income,
           COALESCE(SUM(amount) FILTER (WHERE type = 'EXPENSE'), 0)::int AS expense
      FROM "Transaction"
     WHERE "businessId" = ${businessId} AND status = 'PAID'
       AND "occurredAt" >= ${dayStart(from)} AND "occurredAt" < ${dayEnd(to)}
     GROUP BY 1`;
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const out: TrendBucket[] = [];
  let key = grain === "day" ? from : `${from.slice(0, 7)}-01`;
  while (key <= to && out.length < 400) {
    out.push(byKey.get(key) ?? { key, income: 0, expense: 0 });
    key = grain === "day" ? addDays(key, 1) : addMonths(key, 1);
  }
  return out;
}

/** Paid income per payment method in [from, to], largest first. */
export async function getIncomeByMethod(businessId: string, from: string, to: string) {
  const g = await prisma.transactionPayment.groupBy({
    by: ["method"],
    where: { transaction: { businessId, type: "INCOME", status: "PAID", occurredAt: { gte: dayStart(from), lt: dayEnd(to) } } },
    _sum: { amount: true },
  });
  return g.map((p) => ({ method: p.method, amount: p._sum.amount ?? 0 })).filter((p) => p.amount > 0).sort((a, b) => b.amount - a.amount);
}

/** Paid income per category in [from, to] (sales have no category: grouped by origin instead). */
export async function getIncomeByOrigin(businessId: string, from: string, to: string) {
  const g = await prisma.transaction.groupBy({
    by: ["origin"],
    where: { businessId, type: "INCOME", status: "PAID", occurredAt: { gte: dayStart(from), lt: dayEnd(to) } },
    _sum: { amount: true },
  });
  return g.map((r) => ({ origin: r.origin, amount: r._sum.amount ?? 0 })).filter((r) => r.amount > 0).sort((a, b) => b.amount - a.amount);
}
