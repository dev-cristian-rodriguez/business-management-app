import "server-only";
import { Prisma, type PaymentMethod } from "@prisma/client";
import { resolveOccurredAt } from "@/lib/dates";
import { formatQty } from "@/lib/format";
import { AppError } from "@/lib/http";
import type { SaleInput } from "@/lib/validators";
import { prisma } from "@/lib/db";
import { Actor, assertClient, audit, lineTotal, localeOf, moveStock, nextNumber, num, RECORD_TEXT, runTx, summarize, Tx, TX } from "./core";

/**
 * Sale (products or free): INCOME transaction + split payments, stock decrements
 * (guarded, logged) and a receivable Debt when status = CREDIT. One DB transaction.
 */
export async function createSale(actor: Actor, input: SaleInput) {
  // Idempotent retry (flaky connection / offline queue): same clientRef → the sale already recorded.
  const existing = await findByClientRef(actor.businessId, input.clientRef);
  if (existing) return existing;
  return runTx(async (tx) => {
    const { businessId } = actor;
    const client = await assertClient(tx, businessId, input.clientId);

    const items: Prisma.TransactionItemCreateManyTransactionInput[] = [];
    let subtotal: number;
    let description: string;
    const stockOps: { p: { id: string; name: string }; qty: number }[] = [];

    if (input.mode === "products") {
      const products = await tx.product.findMany({ where: { businessId, id: { in: input.items.map((i) => i.productId) } } });
      const byId = new Map(products.map((p) => [p.id, p]));
      subtotal = 0;
      for (const line of input.items) {
        const p = byId.get(line.productId);
        if (!p) throw new AppError("notFound.productGone", 404);
        if (p.trackStock && num(p.stockQty) < line.quantity) throw new AppError("stock.insufficientLeft", 409, undefined, { product: p.name, qty: formatQty(num(p.stockQty), localeOf(actor)) });
        const lt = lineTotal(line.quantity, line.unitPrice);
        subtotal += lt;
        items.push({ productId: p.id, name: p.name, unit: p.unit, quantity: line.quantity, unitPrice: line.unitPrice, unitCost: p.costPrice, taxRate: p.taxRate, subtotal: lt });
        if (p.trackStock) stockOps.push({ p, qty: line.quantity });
      }
      description = input.description ?? summarize(items.map((i) => ({ name: i.name, quantity: Number(i.quantity) })), localeOf(actor));
    } else {
      subtotal = input.amount!;
      description = input.description ?? RECORD_TEXT[localeOf(actor)].freeSale;
    }

    if (input.discount > subtotal) throw new AppError("sale.discountExceedsSubtotal");
    const amount = subtotal - input.discount;
    if (amount <= 0) throw new AppError("sale.totalPositive");

    let payments: { method: PaymentMethod; amount: number }[] = [];
    if (input.status === "PAID") {
      payments = input.payments?.length ? input.payments : [{ method: "CASH", amount }];
      if (payments.length === 1) payments = [{ method: payments[0].method, amount }];
      const paid = payments.reduce((s, p) => s + p.amount, 0);
      if (paid !== amount) throw new AppError("sale.paymentsMismatch", 400, undefined, { amountPaid: paid, amountTotal: amount });
    }

    if (input.status === "CREDIT" && client) await assertCreditLimit(tx, businessId, client.id, amount);

    const occurredAt = resolveOccurredAt(input.date, input.time);
    const number = await nextNumber(tx, businessId, "txCounter");
    const transaction = await tx.transaction.create({
      data: {
        businessId,
        number,
        type: "INCOME",
        origin: input.mode === "products" ? "SALE" : "FREE_SALE",
        status: input.status,
        occurredAt,
        subtotal,
        discount: input.discount,
        amount,
        description,
        notes: input.notes,
        clientRef: input.clientRef ?? null,
        clientId: client?.id ?? null,
        createdById: actor.userId,
        items: { createMany: { data: items } },
        payments: { createMany: { data: payments } },
      },
    });

    for (const op of stockOps) await moveStock(tx, actor, op.p, -op.qty, "SALE", transaction.id);

    if (input.status === "CREDIT") {
      await tx.debt.create({
        data: { businessId, kind: "RECEIVABLE", description, originalAmount: amount, balance: amount, occurredAt, dueDate: input.dueDate ?? null, clientId: client!.id, transactionId: transaction.id },
      });
    }

    if (input.quoteId) {
      const q = await tx.quote.updateMany({ where: { id: input.quoteId, businessId, status: "OPEN" }, data: { status: "CONVERTED", saleId: transaction.id } });
      if (q.count === 0) throw new AppError("quote.alreadyConverted", 409);
    }
    await audit(tx, actor, "sale.create", transaction.id, { number: transaction.number, amount: transaction.amount, status: transaction.status, description: transaction.description });
    return transaction;
  }, TX).catch(async (e) => {
    // Two submits with the same clientRef raced: return the one that won.
    if (input.clientRef && e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const won = await findByClientRef(actor.businessId, input.clientRef);
      if (won) return won;
    }
    throw e;
  });
}

export async function findByClientRef(businessId: string, clientRef: string | null | undefined) {
  if (!clientRef) return null;
  return prisma.transaction.findUnique({ where: { businessId_clientRef: { businessId, clientRef } } });
}

/** Refuses a credit sale that would push the client's open debt over their credit limit. */
async function assertCreditLimit(tx: Tx, businessId: string, clientId: string, amount: number) {
  const c = await tx.client.findUnique({ where: { id: clientId }, select: { creditLimit: true } });
  if (c?.creditLimit == null) return;
  const open = await tx.debt.aggregate({ where: { businessId, clientId, kind: "RECEIVABLE", status: "OPEN" }, _sum: { balance: true } });
  const outstanding = open._sum.balance ?? 0;
  if (outstanding + amount > c.creditLimit) {
    throw new AppError("sale.creditLimitExceeded", 409, "CREDIT_LIMIT", { amountLimit: c.creditLimit, amountOutstanding: outstanding, amountAvailable: Math.max(0, c.creditLimit - outstanding) });
  }
}
