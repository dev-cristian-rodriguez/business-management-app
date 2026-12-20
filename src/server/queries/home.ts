import "server-only";
import type { TransactionType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { addDays, BUSINESS_TZ, dayEnd, dayStart } from "@/lib/dates";
import { productSelect, txInRange, toProduct } from "./shared";

// ───────────── Home ─────────────
export async function getHome(businessId: string, today: string) {
  const from = addDays(today, -6);
  const [daily, recent, receivable, payable, lowIds, productCount, monthAgg] = await Promise.all([
    // Daily PAID sums for the last 7 business days (America/Bogota), in SQL.
    prisma.$queryRaw<{ day: string; type: TransactionType; total: number }[]>`
      SELECT to_char(("occurredAt" AT TIME ZONE 'UTC') AT TIME ZONE ${BUSINESS_TZ}, 'YYYY-MM-DD') AS day,
             type, SUM(amount)::int AS total
        FROM "Transaction"
       WHERE "businessId" = ${businessId} AND status = 'PAID'
         AND "occurredAt" >= ${dayStart(from)} AND "occurredAt" < ${dayEnd(today)}
       GROUP BY 1, 2`,
    txInRange(businessId, from, today, {}, 6),
    prisma.debt.aggregate({ where: { businessId, kind: "RECEIVABLE", status: "OPEN" }, _sum: { balance: true }, _count: true }),
    prisma.debt.aggregate({ where: { businessId, kind: "PAYABLE", status: "OPEN" }, _sum: { balance: true }, _count: true }),
    prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Product"
       WHERE "businessId" = ${businessId} AND "trackStock" AND "stockQty" <= "lowStockThreshold"
       ORDER BY ("stockQty" - "lowStockThreshold") ASC, name ASC
       LIMIT 8`,
    prisma.product.count({ where: { businessId } }),
    prisma.transaction.groupBy({
      by: ["type"],
      where: { businessId, status: "PAID", occurredAt: { gte: dayStart(`${today.slice(0, 7)}-01`), lt: dayEnd(today) } },
      _sum: { amount: true },
    }),
  ]);
  const sum = (key: string, type: TransactionType) => daily.find((d) => d.day === key && d.type === type)?.total ?? 0;
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((key) => ({ key, income: sum(key, "INCOME"), expense: sum(key, "EXPENSE") }));
  const low = lowIds.length ? await prisma.product.findMany({ where: { id: { in: lowIds.map((r) => r.id) } }, select: productSelect }) : [];
  const order = new Map(lowIds.map((r, i) => [r.id, i]));
  return {
    days,
    today: days[6],
    month: {
      income: monthAgg.find((m) => m.type === "INCOME")?._sum.amount ?? 0,
      expense: monthAgg.find((m) => m.type === "EXPENSE")?._sum.amount ?? 0,
    },
    recent,
    receivable: { total: receivable._sum.balance ?? 0, count: receivable._count },
    payable: { total: payable._sum.balance ?? 0, count: payable._count },
    lowStock: low.map(toProduct).sort((a, b) => order.get(a.id)! - order.get(b.id)!),
    productCount,
  };
}
