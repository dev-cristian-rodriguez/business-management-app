import "server-only";
import { type PaymentMethod } from "@prisma/client";
import { prisma } from "@/lib/db";
import { dayEnd, dayStart } from "@/lib/dates";
import type { CashClosingInput } from "@/lib/validators";
import { Actor, audit, runTx, Tx } from "./core";

/** Cash movements of one business day: everything PAID with method CASH (sales, expenses, payments). */
export async function cashSummary(businessId: string, date: string, db: Tx | typeof prisma = prisma) {
  const rows = await db.transactionPayment.groupBy({
    by: ["method"],
    where: { transaction: { businessId, status: "PAID", type: "INCOME", occurredAt: { gte: dayStart(date), lt: dayEnd(date) } } },
    _sum: { amount: true },
  });
  const out = await db.transactionPayment.groupBy({
    by: ["method"],
    where: { transaction: { businessId, status: "PAID", type: "EXPENSE", occurredAt: { gte: dayStart(date), lt: dayEnd(date) } } },
    _sum: { amount: true },
  });
  const byMethod = (list: typeof rows) => Object.fromEntries(list.map((r) => [r.method, r._sum.amount ?? 0])) as Partial<Record<PaymentMethod, number>>;
  const income = byMethod(rows);
  const expense = byMethod(out);
  return { income, expense, cashIn: income.CASH ?? 0, cashOut: expense.CASH ?? 0 };
}

export async function closeCashRegister(actor: Actor, input: CashClosingInput) {
  return runTx(async (tx) => {
    const s = await cashSummary(actor.businessId, input.date, tx);
    const expectedCash = input.openingCash + s.cashIn - s.cashOut;
    const closing = await tx.cashClosing.create({
      data: {
        businessId: actor.businessId,
        date: input.date,
        openingCash: input.openingCash,
        cashIn: s.cashIn,
        cashOut: s.cashOut,
        expectedCash,
        countedCash: input.countedCash,
        difference: input.countedCash - expectedCash,
        note: input.note,
        userId: actor.userId,
      },
    });
    await audit(tx, actor, "cash.close", closing.id, { date: closing.date, expected: closing.expectedCash, counted: closing.countedCash, difference: closing.difference });
    return closing;
  });
}
