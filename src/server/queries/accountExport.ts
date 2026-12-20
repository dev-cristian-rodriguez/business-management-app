import "server-only";
import { prisma } from "@/lib/db";

export const EXPORT_FORMAT_VERSION = 1;

/**
 * Everything a business owner can take with them (Ley 1581 de 2012: right to access their data).
 * Members are exported as name, email and role only: never password hashes, sessions or tokens.
 * Decimal quantities serialize as strings, dates as ISO strings.
 */
export async function exportBusinessData(businessId: string) {
  const where = { businessId };
  const [business, members, clients, suppliers, products, transactions, debts, quotes, recurringExpenses, cashClosings, expenseCategories] = await Promise.all([
    prisma.business.findUniqueOrThrow({ where: { id: businessId }, select: { id: true, name: true, category: true, phone: true, address: true, taxId: true, createdAt: true } }),
    prisma.membership.findMany({ where, select: { role: true, createdAt: true, user: { select: { name: true, email: true } } }, orderBy: { createdAt: "asc" } }),
    prisma.client.findMany({ where, orderBy: { name: "asc" } }),
    prisma.supplier.findMany({ where, orderBy: { name: "asc" } }),
    prisma.product.findMany({ where, orderBy: { name: "asc" } }),
    prisma.transaction.findMany({ where, include: { items: true, payments: true }, orderBy: { number: "asc" } }),
    prisma.debt.findMany({ where, include: { payments: true }, orderBy: { occurredAt: "asc" } }),
    prisma.quote.findMany({ where, include: { items: true }, orderBy: { number: "asc" } }),
    prisma.recurringExpense.findMany({ where, orderBy: { createdAt: "asc" } }),
    prisma.cashClosing.findMany({ where, orderBy: { date: "asc" } }),
    prisma.expenseCategory.findMany({ where, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);
  return {
    format: "business-management-export",
    version: EXPORT_FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    business,
    members: members.map((m) => ({ name: m.user.name, email: m.user.email, role: m.role, since: m.createdAt })),
    clients,
    suppliers,
    products,
    transactions,
    debts,
    quotes,
    recurringExpenses,
    cashClosings,
    expenseCategories,
  };
}
