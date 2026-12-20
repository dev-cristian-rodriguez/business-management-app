import "server-only";
import type { PaymentMethod, TransactionType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { addDays, BUSINESS_TZ, dayEnd, dayStart } from "@/lib/dates";

/** Dashboard windows (days). Daily bars for 7/30, weekly bars for 90. */
export const DASHBOARD_RANGES = [7, 30, 90] as const;
export type DashboardRange = (typeof DASHBOARD_RANGES)[number];
export const isDashboardRange = (v: unknown): v is DashboardRange => DASHBOARD_RANGES.includes(Number(v) as DashboardRange);

/**
 * Desktop home: totals for the last `range` days vs the `range` days before, the series for the
 * chart and how the period's paid income was collected. Balance counts PAID only (as elsewhere).
 */
export async function getDashboard(businessId: string, today: string, range: DashboardRange) {
  const from = addDays(today, -(range - 1));
  const prevFrom = addDays(from, -range);
  const [daily, sales, methods] = await Promise.all([
    prisma.$queryRaw<{ day: string; type: TransactionType; total: number }[]>`
      SELECT to_char(("occurredAt" AT TIME ZONE 'UTC') AT TIME ZONE ${BUSINESS_TZ}, 'YYYY-MM-DD') AS day,
             type, SUM(amount)::int AS total
        FROM "Transaction"
       WHERE "businessId" = ${businessId} AND status = 'PAID'
         AND "occurredAt" >= ${dayStart(prevFrom)} AND "occurredAt" < ${dayEnd(today)}
       GROUP BY 1, 2`,
    prisma.$queryRaw<{ cur: number; prev: number }[]>`
      SELECT COUNT(*) FILTER (WHERE "occurredAt" >= ${dayStart(from)})::int AS cur,
             COUNT(*) FILTER (WHERE "occurredAt" <  ${dayStart(from)})::int AS prev
        FROM "Transaction"
       WHERE "businessId" = ${businessId} AND origin IN ('SALE', 'FREE_SALE')
         AND "occurredAt" >= ${dayStart(prevFrom)} AND "occurredAt" < ${dayEnd(today)}`,
    prisma.$queryRaw<{ method: PaymentMethod; total: number }[]>`
      SELECT p.method, SUM(p.amount)::int AS total
        FROM "TransactionPayment" p
        JOIN "Transaction" t ON t.id = p."transactionId"
       WHERE t."businessId" = ${businessId} AND t.type = 'INCOME' AND t.status = 'PAID'
         AND t."occurredAt" >= ${dayStart(from)} AND t."occurredAt" < ${dayEnd(today)}
       GROUP BY 1
       ORDER BY 2 DESC`,
  ]);

  const byDay = new Map<string, { income: number; expense: number }>();
  for (const r of daily) {
    const d = byDay.get(r.day) ?? { income: 0, expense: 0 };
    if (r.type === "INCOME") d.income += r.total;
    else d.expense += r.total;
    byDay.set(r.day, d);
  }
  const sumDays = (start: string, n: number) => {
    const acc = { income: 0, expense: 0 };
    for (let i = 0; i < n; i++) {
      const d = byDay.get(addDays(start, i));
      if (!d) continue;
      acc.income += d.income;
      acc.expense += d.expense;
    }
    return acc;
  };

  // 7/30 days: one bar per day. 90 days: one bar per 7-day block, ending today.
  const step = range === 90 ? 7 : 1;
  const bars = Math.ceil(range / step);
  const series = Array.from({ length: bars }, (_, i) => {
    const end = addDays(today, -(bars - 1 - i) * step);
    const start = addDays(end, -(step - 1));
    return { start, end, ...sumDays(start, step) };
  });

  return {
    range,
    from,
    current: { ...sumDays(from, range), sales: sales[0]?.cur ?? 0 },
    previous: { ...sumDays(prevFrom, range), sales: sales[0]?.prev ?? 0 },
    series,
    methods: methods.filter((m) => m.total > 0),
  };
}
export type Dashboard = Awaited<ReturnType<typeof getDashboard>>;
