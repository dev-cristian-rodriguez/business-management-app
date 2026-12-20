import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { todayKey } from "@/lib/dates";
import type { DebtPaymentInput, ExpenseInput, SaleInput } from "@/lib/validators";
import { createBusiness, createProduct, type Actor } from "@/server/ledger";

export { prisma };
export const today = todayKey();

/** A fresh user + business per test, so tests are isolated without wiping the database. */
export async function newBusiness(name = "Test") {
  const user = await prisma.user.create({ data: { name: "Tester", email: `t-${randomUUID()}@test.local`, passwordHash: "x" } });
  const business = await createBusiness(user.id, { name, category: "Otro" }, undefined, "es");
  const actor: Actor = { businessId: business.id, userId: user.id };
  const categories = await prisma.expenseCategory.findMany({ where: { businessId: business.id } });
  const purchase = categories.find((c) => c.isPurchase)!;
  const other = categories.find((c) => !c.isPurchase)!;
  return { user, business, actor, purchase, other };
}

export async function product(actor: Actor, o: { name?: string; salePrice?: number; costPrice?: number; stockQty?: number; unit?: "UNIT" | "KG"; trackStock?: boolean } = {}) {
  return createProduct(actor, {
    businessId: actor.businessId,
    name: o.name ?? `P-${randomUUID().slice(0, 6)}`,
    salePrice: o.salePrice ?? 10_000,
    costPrice: o.costPrice ?? 6_000,
    stockQty: o.stockQty ?? 10,
    lowStockThreshold: 2,
    unit: o.unit ?? "UNIT",
    trackStock: o.trackStock ?? true,
  });
}

export const client = (actor: Actor, name = "Cliente") => prisma.client.create({ data: { businessId: actor.businessId, name } });
export const supplier = (actor: Actor, name = "Proveedor") => prisma.supplier.create({ data: { businessId: actor.businessId, name } });

export function sale(o: Partial<SaleInput> & Pick<SaleInput, "items">): SaleInput {
  return { mode: "products", date: today, time: null, status: "PAID", discount: 0, payments: undefined, clientId: null, description: null, notes: null, quoteId: null, amount: null, ...o } as SaleInput;
}
export function expense(o: Partial<ExpenseInput> & Pick<ExpenseInput, "categoryId" | "amount">): ExpenseInput {
  return { date: today, time: null, status: "PAID", method: "CASH", supplierId: null, description: null, notes: null, restock: [], ...o } as ExpenseInput;
}
export function payment(o: Partial<DebtPaymentInput> & Pick<DebtPaymentInput, "partyId" | "amount">): DebtPaymentInput {
  return { kind: "RECEIVABLE", debtId: null, method: "CASH", date: today, note: null, settle: false, ...o } as DebtPaymentInput;
}

export const stockOf = async (id: string) => (await prisma.product.findUniqueOrThrow({ where: { id } })).stockQty.toNumber();
export const openBalance = async (clientId: string) => (await prisma.debt.aggregate({ where: { clientId, status: "OPEN" }, _sum: { balance: true } }))._sum.balance ?? 0;
