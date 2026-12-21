import "server-only";
import { getTranslations } from "next-intl/server";
import type { TransactionType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { dayEnd, dayStart } from "@/lib/dates";
import { getProductProfit, getSalesProfit } from "./reports";
import { n, txInRange } from "./shared";

/** Period totals computed in the database (cash basis: PAID only). */
export async function getBalanceTotals(businessId: string, from: string, to: string) {
  const g = await prisma.transaction.groupBy({
    by: ["type"],
    where: { businessId, status: "PAID", occurredAt: { gte: dayStart(from), lt: dayEnd(to) } },
    _sum: { amount: true },
  });
  const totalIncome = g.find((x) => x.type === "INCOME")?._sum.amount ?? 0;
  const totalExpense = g.find((x) => x.type === "EXPENSE")?._sum.amount ?? 0;
  return { totalIncome, totalExpense, balance: totalIncome - totalExpense };
}

export const BALANCE_PAGE = 50;

/** One tab of the Balance list, newest first, bounded by `limit` (the page asks for more). */
export async function getBalanceList(businessId: string, from: string, to: string, type: TransactionType, limit = BALANCE_PAGE) {
  const [rows, count] = await Promise.all([
    txInRange(businessId, from, to, { type }, limit),
    prisma.transaction.count({ where: { businessId, type, occurredAt: { gte: dayStart(from), lt: dayEnd(to) } } }),
  ]);
  return { items: rows, count, hasMore: count > rows.length };
}

/** Full period (both types) — used by the CSV export only. */
export async function getBalance(businessId: string, from: string, to: string) {
  const [all, totals] = await Promise.all([txInRange(businessId, from, to), getBalanceTotals(businessId, from, to)]);
  return { income: all.filter((t) => t.type === "INCOME"), expense: all.filter((t) => t.type === "EXPENSE"), ...totals };
}

/** "Ver Balance": breakdowns for the period. */
export async function getBalanceReport(businessId: string, from: string, to: string) {
  const range = { gte: dayStart(from), lt: dayEnd(to) };
  const [payments, expenses, top, grossProfit, sales] = await Promise.all([
    prisma.transactionPayment.groupBy({
      by: ["method"],
      where: { transaction: { businessId, type: "INCOME", status: "PAID", occurredAt: range } },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({ by: ["categoryId"], where: { businessId, type: "EXPENSE", status: "PAID", occurredAt: range }, _sum: { amount: true } }),
    // Same SQL (and the same profit definition) as the Reports page; never loads sale lines.
    getProductProfit(businessId, from, to, "revenue", 8),
    getSalesProfit(businessId, from, to),
    prisma.transaction.aggregate({ where: { businessId, origin: { in: ["SALE", "FREE_SALE"] }, occurredAt: range }, _sum: { amount: true }, _count: true }),
  ]);
  const [categories, t] = await Promise.all([
    prisma.expenseCategory.findMany({ where: { businessId }, select: { id: true, name: true, icon: true } }),
    getTranslations("exports"),
  ]);
  const catById = new Map(categories.map((c) => [c.id, c]));


  return {
    byMethod: payments.map((p) => ({ method: p.method, amount: p._sum.amount ?? 0 })).sort((a, b) => b.amount - a.amount),
    byCategory: expenses
      .map((e) => ({ name: (e.categoryId && catById.get(e.categoryId)?.name) || t("uncategorized"), icon: (e.categoryId && catById.get(e.categoryId)?.icon) || "receipt", amount: e._sum.amount ?? 0 }))
      .sort((a, b) => b.amount - a.amount),
    topProducts: top.map((p) => ({ name: p.name, unit: p.unit, qty: p.units, revenue: p.revenue, cost: p.cost })),
    salesCount: sales._count,
    salesTotal: sales._sum.amount ?? 0,
    grossProfit,
  };
}

export async function getTransaction(businessId: string, id: string) {
  const t = await prisma.transaction.findFirst({
    where: { id, businessId },
    include: {
      client: { select: { id: true, name: true, phone: true } },
      supplier: { select: { id: true, name: true, phone: true } },
      category: { select: { name: true, icon: true } },
      createdBy: { select: { name: true } },
      items: { include: { product: { select: { imageId: true, icon: true } } } },
      payments: true,
      debt: { include: { payments: { orderBy: { occurredAt: "desc" } } } },
      debtPayments: { include: { debt: { select: { description: true, transaction: { select: { id: true, number: true } } } } } },
      quote: { select: { id: true, number: true } },
    },
  });
  if (!t) return null;
  const items = t.items.map((i) => ({ ...i, quantity: n(i.quantity), imageId: i.product?.imageId ?? null, icon: i.product?.icon ?? null }));
  const profit = t.origin === "SALE" ? items.reduce((s, i) => s + i.subtotal - Math.round(i.quantity * i.unitCost), 0) - t.discount : null;
  return { ...t, items, profit };
}
export type TransactionDetail = NonNullable<Awaited<ReturnType<typeof getTransaction>>>;
