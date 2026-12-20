import "server-only";
import { Prisma } from "@prisma/client";
import { nextOccurrence, resolveOccurredAt } from "@/lib/dates";
import { AppError } from "@/lib/http";
import type { ExpenseInput } from "@/lib/validators";
import { findByClientRef } from "./sales";
import { Actor, allocatePurchase, assertSupplier, audit, localeOf, moveStock, nextNumber, num, runTx, summarize, Tx, weightedCost } from "./core";

export async function createExpense(actor: Actor, input: ExpenseInput) {
  const existing = await findByClientRef(actor.businessId, input.clientRef);
  if (existing) return existing;
  return runTx((tx) => createExpenseTx(tx, actor, input)).catch(async (e) => {
    if (input.clientRef && e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const won = await findByClientRef(actor.businessId, input.clientRef);
      if (won) return won;
    }
    throw e;
  });
}

export async function createExpenseTx(tx: Tx, actor: Actor, input: ExpenseInput) {
  {
    const { businessId } = actor;
    const category = await tx.expenseCategory.findFirst({ where: { id: input.categoryId, businessId } });
    if (!category) throw new AppError("notFound.category", 404);
    const supplier = await assertSupplier(tx, businessId, input.supplierId);

    const items: Prisma.TransactionItemCreateManyTransactionInput[] = [];
    const restockOps: { p: { id: string; name: string }; qty: number }[] = [];
    const costUpdates: { id: string; costPrice: number }[] = [];
    if (input.restock.length) {
      const products = await tx.product.findMany({ where: { businessId, id: { in: input.restock.map((r) => r.productId) } } });
      const byId = new Map(products.map((p) => [p.id, p]));
      const lines = input.restock.map((r) => {
        const p = byId.get(r.productId);
        if (!p) throw new AppError("notFound.productGone", 404);
        return { p, qty: r.quantity };
      });
      const allocated = allocatePurchase(input.amount, lines.map((l) => ({ quantity: l.qty, costPrice: l.p.costPrice })));
      lines.forEach(({ p, qty }, i) => {
        const unitCost = Math.round(allocated[i] / qty);
        items.push({ productId: p.id, name: p.name, unit: p.unit, quantity: qty, unitPrice: unitCost, unitCost, subtotal: allocated[i] });
        if (p.trackStock) {
          restockOps.push({ p, qty });
          costUpdates.push({ id: p.id, costPrice: weightedCost(num(p.stockQty), p.costPrice, qty, unitCost) });
        }
      });
    }

    const description = input.description ?? (items.length ? summarize(items.map((i) => ({ name: i.name, quantity: Number(i.quantity) })), localeOf(actor)) : category.name);
    const occurredAt = resolveOccurredAt(input.date, input.time);
    const number = await nextNumber(tx, businessId, "txCounter");
    const transaction = await tx.transaction.create({
      data: {
        businessId,
        number,
        clientRef: input.clientRef ?? null,
        type: "EXPENSE",
        origin: "EXPENSE",
        status: input.status,
        occurredAt,
        subtotal: input.amount,
        amount: input.amount,
        description,
        notes: input.notes,
        categoryId: category.id,
        supplierId: supplier?.id ?? null,
        createdById: actor.userId,
        items: { createMany: { data: items } },
        payments: input.status === "PAID" ? { create: { method: input.method, amount: input.amount } } : undefined,
      },
    });
    for (const op of restockOps) await moveStock(tx, actor, op.p, op.qty, "PURCHASE", transaction.id);
    for (const c of costUpdates) await tx.product.update({ where: { id: c.id, businessId }, data: { costPrice: c.costPrice } });

    if (input.status === "CREDIT") {
      await tx.debt.create({
        data: { businessId, kind: "PAYABLE", description, originalAmount: input.amount, balance: input.amount, occurredAt, dueDate: input.dueDate ?? null, supplierId: supplier!.id, transactionId: transaction.id },
      });
    }
    if (input.repeat) {
      const day = Number(input.date.slice(8, 10));
      await tx.recurringExpense.create({
        data: {
          businessId,
          description,
          amount: input.amount,
          method: input.method,
          categoryId: category.id,
          supplierId: supplier?.id ?? null,
          frequency: input.repeat,
          anchorDay: input.repeat === "MONTHLY" ? day : null,
          nextDate: nextOccurrence(input.date, input.repeat, day),
        },
      });
    }
    await audit(tx, actor, "expense.create", transaction.id, { number: transaction.number, amount: transaction.amount, status: transaction.status, description: transaction.description });
    return transaction;
  }
}
