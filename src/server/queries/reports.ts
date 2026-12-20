import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { addDays, BUSINESS_TZ, dayEnd, dayStart, periodRange, type Period } from "@/lib/dates";

/**
 * Reports: everything is aggregated in Postgres (GROUP BY), never by loading rows.
 * Sales = INCOME transactions with origin SALE or FREE_SALE, any status (a credit sale is still a
 * sale). Income/expenses follow the Balance rule (cash basis: PAID only).
 * Times are bucketed in Bogotá: `occurredAt` is a UTC `timestamp without time zone`, so it is first
 * marked as UTC and then converted (`AT TIME ZONE 'UTC' AT TIME ZONE <BUSINESS_TZ>`).
 */

export type ProductSort = "profit" | "revenue" | "units";
export const PRODUCT_SORTS: ProductSort[] = ["profit", "revenue", "units"];
export const isProductSort = (v: unknown): v is ProductSort => typeof v === "string" && (PRODUCT_SORTS as string[]).includes(v);

export type ProductProfit = {
  key: string;
  productId: string | null;
  name: string;
  unit: string;
  units: number;
  /** Item subtotals minus each sale's discount, spread in proportion to the item's share. */
  revenue: number;
  /** Σ quantity × unitCost snapshot at sale time. */
  cost: number;
  profit: number;
  /** profit / revenue × 100, one decimal; null when there is no revenue. */
  margin: number | null;
  sales: number;
};

const range = (from: string, to: string) => ({ start: dayStart(from), end: dayEnd(to) });
const LOCAL_TS = Prisma.sql`(t."occurredAt" AT TIME ZONE 'UTC' AT TIME ZONE ${BUSINESS_TZ})`;
const ORDER: Record<ProductSort, Prisma.Sql> = {
  profit: Prisma.sql`profit DESC, revenue DESC`,
  revenue: Prisma.sql`revenue DESC, profit DESC`,
  units: Prisma.sql`units DESC, revenue DESC`,
};

/**
 * Profit per product for sales with items in [from, to]. Lines whose product was deleted are
 * grouped by their snapshot name.
 */
export async function getProductProfit(businessId: string, from: string, to: string, sort: ProductSort = "profit", limit = 500): Promise<ProductProfit[]> {
  const { start, end } = range(from, to);
  const rows = await prisma.$queryRaw<{ key: string; productId: string | null; name: string; unit: string; units: number; revenue: number; cost: number; profit: number; sales: number }[]>`
    WITH lines AS (
      SELECT i."productId", i.name, i.unit::text AS unit, i.quantity, i."transactionId",
             i.subtotal - CASE WHEN t.subtotal > 0 THEN i.subtotal::numeric * t.discount / t.subtotal ELSE 0 END AS net,
             i.quantity * i."unitCost" AS cost
        FROM "TransactionItem" i
        JOIN "Transaction" t ON t.id = i."transactionId"
       WHERE t."businessId" = ${businessId} AND t.type = 'INCOME' AND t.origin = 'SALE'
         AND t."occurredAt" >= ${start} AND t."occurredAt" < ${end}
    )
    SELECT COALESCE(l."productId", 'name:' || l.name) AS key,
           l."productId",
           COALESCE(MAX(p.name), MAX(l.name)) AS name,
           COALESCE(MAX(p.unit::text), MAX(l.unit)) AS unit,
           SUM(l.quantity)::float8 AS units,
           ROUND(SUM(l.net))::int AS revenue,
           ROUND(SUM(l.cost))::int AS cost,
           (ROUND(SUM(l.net)) - ROUND(SUM(l.cost)))::int AS profit,
           COUNT(DISTINCT l."transactionId")::int AS sales
      FROM lines l
      LEFT JOIN "Product" p ON p.id = l."productId"
     GROUP BY COALESCE(l."productId", 'name:' || l.name), l."productId"
     ORDER BY ${ORDER[sort]}, name ASC
     LIMIT ${limit}`;
  return rows.map((r) => ({ ...r, units: Number(r.units), margin: r.revenue > 0 ? Math.round((r.profit / r.revenue) * 1000) / 10 : null }));
}

/** Gross profit of all product sales in [from, to] (discounts spread over lines), in SQL. */
export async function getSalesProfit(businessId: string, from: string, to: string): Promise<number> {
  const { start, end } = range(from, to);
  const [r] = await prisma.$queryRaw<{ profit: number }[]>`
    SELECT COALESCE(ROUND(SUM(i.subtotal - CASE WHEN t.subtotal > 0 THEN i.subtotal::numeric * t.discount / t.subtotal ELSE 0 END))
                  - ROUND(SUM(i.quantity * i."unitCost")), 0)::int AS profit
      FROM "TransactionItem" i
      JOIN "Transaction" t ON t.id = i."transactionId"
     WHERE t."businessId" = ${businessId} AND t.type = 'INCOME' AND t.origin = 'SALE'
       AND t."occurredAt" >= ${start} AND t."occurredAt" < ${end}`;
  return r?.profit ?? 0;
}

export type HourBucket = { slot: number; count: number; total: number };

/** Sales count and amount per ISO weekday (1 = Monday … 7 = Sunday), all 7 days present. */
export async function getSalesByWeekday(businessId: string, from: string, to: string): Promise<HourBucket[]> {
  const { start, end } = range(from, to);
  const rows = await prisma.$queryRaw<HourBucket[]>`
    SELECT EXTRACT(ISODOW FROM ${LOCAL_TS})::int AS slot, COUNT(*)::int AS count, COALESCE(SUM(t.amount), 0)::int AS total
      FROM "Transaction" t
     WHERE t."businessId" = ${businessId} AND t.type = 'INCOME' AND t.origin IN ('SALE', 'FREE_SALE')
       AND t."occurredAt" >= ${start} AND t."occurredAt" < ${end}
     GROUP BY 1`;
  return Array.from({ length: 7 }, (_, i) => rows.find((r) => r.slot === i + 1) ?? { slot: i + 1, count: 0, total: 0 });
}

/** Sales count and amount per hour of day (0–23, Bogotá), all 24 hours present. */
export async function getSalesByHour(businessId: string, from: string, to: string): Promise<HourBucket[]> {
  const { start, end } = range(from, to);
  const rows = await prisma.$queryRaw<HourBucket[]>`
    SELECT EXTRACT(HOUR FROM ${LOCAL_TS})::int AS slot, COUNT(*)::int AS count, COALESCE(SUM(t.amount), 0)::int AS total
      FROM "Transaction" t
     WHERE t."businessId" = ${businessId} AND t.type = 'INCOME' AND t.origin IN ('SALE', 'FREE_SALE')
       AND t."occurredAt" >= ${start} AND t."occurredAt" < ${end}
     GROUP BY 1`;
  return Array.from({ length: 24 }, (_, h) => rows.find((r) => r.slot === h) ?? { slot: h, count: 0, total: 0 });
}

export type PeriodTotals = { income: number; expenses: number; profit: number; sales: number; avgTicket: number };

/** Income/expenses (PAID), profit = income − expenses, number of sales and average ticket. */
export async function getPeriodTotals(businessId: string, from: string, to: string): Promise<PeriodTotals> {
  const { start, end } = range(from, to);
  const [r] = await prisma.$queryRaw<{ income: number; expenses: number; sales: number; salesAmount: number }[]>`
    SELECT COALESCE(SUM(amount) FILTER (WHERE status = 'PAID' AND type = 'INCOME'), 0)::int AS income,
           COALESCE(SUM(amount) FILTER (WHERE status = 'PAID' AND type = 'EXPENSE'), 0)::int AS expenses,
           (COUNT(*) FILTER (WHERE type = 'INCOME' AND origin IN ('SALE', 'FREE_SALE')))::int AS sales,
           COALESCE(SUM(amount) FILTER (WHERE type = 'INCOME' AND origin IN ('SALE', 'FREE_SALE')), 0)::int AS "salesAmount"
      FROM "Transaction"
     WHERE "businessId" = ${businessId} AND "occurredAt" >= ${start} AND "occurredAt" < ${end}`;
  return { income: r.income, expenses: r.expenses, profit: r.income - r.expenses, sales: r.sales, avgTicket: r.sales ? Math.round(r.salesAmount / r.sales) : 0 };
}

/**
 * The period right before [from, to]: the previous day/week/month/year for calendar periods,
 * or the same number of days immediately before for a custom range.
 */
export function previousRange(period: Period, from: string, to: string): { from: string; to: string } {
  if (period !== "range") return periodRange(period, addDays(from, -1));
  const days = Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000) + 1;
  return { from: addDays(from, -days), to: addDays(from, -1) };
}

/** % change from `before` to `now` (one decimal); null when there is no baseline. */
export function pctChange(now: number, before: number): number | null {
  if (before === 0) return now === 0 ? 0 : null;
  return Math.round(((now - before) / Math.abs(before)) * 1000) / 10;
}

export type TopCustomer = { id: string; name: string; phone: string | null; revenue: number; sales: number; openDebt: number };

/** Customers by sales amount in the period, with their current open receivable balance. */
export async function getTopCustomers(businessId: string, from: string, to: string, limit = 10): Promise<TopCustomer[]> {
  const { start, end } = range(from, to);
  return prisma.$queryRaw<TopCustomer[]>`
    SELECT c.id, c.name, c.phone, s.revenue, s.sales,
           COALESCE((SELECT SUM(d.balance) FROM "Debt" d
                      WHERE d."clientId" = c.id AND d."businessId" = ${businessId} AND d.kind = 'RECEIVABLE' AND d.status = 'OPEN'), 0)::int AS "openDebt"
      FROM (SELECT t."clientId", SUM(t.amount)::int AS revenue, COUNT(*)::int AS sales
              FROM "Transaction" t
             WHERE t."businessId" = ${businessId} AND t.type = 'INCOME' AND t.origin IN ('SALE', 'FREE_SALE')
               AND t."clientId" IS NOT NULL AND t."occurredAt" >= ${start} AND t."occurredAt" < ${end}
             GROUP BY t."clientId") s
      JOIN "Client" c ON c.id = s."clientId" AND c."businessId" = ${businessId}
     ORDER BY s.revenue DESC, c.name ASC
     LIMIT ${limit}`;
}

/** Everything the /reports page shows, in parallel. */
export async function getReports(businessId: string, period: Period, from: string, to: string, sort: ProductSort) {
  const prev = previousRange(period, from, to);
  const [products, weekdays, hours, current, previous, customers] = await Promise.all([
    getProductProfit(businessId, from, to, sort),
    getSalesByWeekday(businessId, from, to),
    getSalesByHour(businessId, from, to),
    getPeriodTotals(businessId, from, to),
    getPeriodTotals(businessId, prev.from, prev.to),
    getTopCustomers(businessId, from, to),
  ]);
  const topByUnits = [...products].sort((a, b) => b.units - a.units || b.revenue - a.revenue).slice(0, 10);
  const topByRevenue = [...products].sort((a, b) => b.revenue - a.revenue || b.units - a.units).slice(0, 10);
  return { products, topByUnits, topByRevenue, weekdays, hours, current, previous, prev, customers };
}
