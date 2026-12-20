import "server-only";
import { prisma } from "@/lib/db";
import { cashSummary } from "@/server/ledger";

// ───────────── Settings ─────────────
export async function getSettings(businessId: string) {
  const [members, categories] = await Promise.all([
    prisma.membership.findMany({ where: { businessId }, include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: "asc" } }),
    prisma.expenseCategory.findMany({ where: { businessId }, include: { _count: { select: { transactions: true } } }, orderBy: [{ archived: "asc" }, { sortOrder: "asc" }] }),
  ]);
  return { members, categories };
}

// ───────────── Recurring expenses ─────────────
const recurringInclude = { category: { select: { id: true, name: true, icon: true } }, supplier: { select: { id: true, name: true } } } as const;

export async function getRecurring(businessId: string) {
  return prisma.recurringExpense.findMany({ where: { businessId }, include: recurringInclude, orderBy: [{ active: "desc" }, { nextDate: "asc" }] });
}
export type RecurringRow = Awaited<ReturnType<typeof getRecurring>>[number];

/** Active templates whose next occurrence is today or earlier (shown on Inicio to confirm). */
export async function getDueRecurring(businessId: string, today: string) {
  return prisma.recurringExpense.findMany({ where: { businessId, active: true, nextDate: { lte: today } }, include: recurringInclude, orderBy: { nextDate: "asc" }, take: 10 });
}

// ───────────── Cash register ─────────────
export async function getCashDay(businessId: string, date: string) {
  const [summary, closings, recent] = await Promise.all([
    cashSummary(businessId, date),
    prisma.cashClosing.findMany({ where: { businessId, date }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.cashClosing.findMany({ where: { businessId }, include: { user: { select: { name: true } } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 15 }),
  ]);
  const last = await prisma.cashClosing.findFirst({ where: { businessId, date: { lt: date } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], select: { countedCash: true } });
  return { ...summary, closings, recent, suggestedOpening: last?.countedCash ?? 0 };
}

export async function getExpenseCategories(businessId: string) {
  return prisma.expenseCategory.findMany({ where: { businessId, archived: false }, select: { id: true, name: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
}
