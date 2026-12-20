import "server-only";
import { prisma } from "@/lib/db";
import { nextOccurrence } from "@/lib/dates";
import { AppError } from "@/lib/http";
import type { RecurringInput } from "@/lib/validators";
import { Actor, assertSupplier, audit, runTx, Tx } from "./core";
import { createExpenseTx } from "./expenses";

export async function assertCategory(tx: Tx, businessId: string, id: string) {
  const c = await tx.expenseCategory.findFirst({ where: { id, businessId }, select: { id: true } });
  if (!c) throw new AppError("notFound.category", 404);
}

export async function createRecurring(actor: Actor, input: RecurringInput) {
  return runTx(async (tx) => {
    await assertCategory(tx, actor.businessId, input.categoryId);
    await assertSupplier(tx, actor.businessId, input.supplierId);
    const r = await tx.recurringExpense.create({
      data: { ...input, businessId: actor.businessId, anchorDay: input.frequency === "MONTHLY" ? Number(input.nextDate.slice(8, 10)) : null },
    });
    await audit(tx, actor, "recurring.create", r.id, { description: r.description, amount: r.amount });
    return r;
  });
}

export async function updateRecurring(actor: Actor, id: string, input: Partial<RecurringInput> & { active?: boolean }) {
  return runTx(async (tx) => {
    const r = await tx.recurringExpense.findFirst({ where: { id, businessId: actor.businessId } });
    if (!r) throw new AppError("notFound.recurring", 404);
    if (input.categoryId) await assertCategory(tx, actor.businessId, input.categoryId);
    if (input.supplierId) await assertSupplier(tx, actor.businessId, input.supplierId);
    const frequency = input.frequency ?? r.frequency;
    const nextDate = input.nextDate ?? r.nextDate;
    await audit(tx, actor, "recurring.update", id, { description: input.description ?? r.description, active: input.active ?? r.active });
    return tx.recurringExpense.update({
      where: { id },
      data: { ...input, anchorDay: frequency === "MONTHLY" ? (input.nextDate ? Number(nextDate.slice(8, 10)) : (r.anchorDay ?? Number(nextDate.slice(8, 10)))) : null },
    });
  });
}

/**
 * Books (or skips) one occurrence of a recurring expense. The occurrence is pinned to `opts.date`
 * (the due date the user saw) or, if absent, to the due date read before the transaction, so a
 * concurrent double tap, or runTx retrying after a serialization conflict, can never move on and
 * book the following period: the loser gets 409.
 */
export async function bookRecurring(actor: Actor, id: string, opts: { skip?: boolean; date?: string } = {}) {
  const due = opts.date ?? (await prisma.recurringExpense.findFirst({ where: { id, businessId: actor.businessId }, select: { nextDate: true } }))?.nextDate;
  if (!due) throw new AppError("notFound.recurring", 404);
  return runTx(async (tx) => {
    const r = await tx.recurringExpense.findFirst({ where: { id, businessId: actor.businessId, active: true } });
    if (!r) throw new AppError("notFound.recurring", 404);
    if (r.nextDate !== due) throw new AppError("recurring.alreadyBooked", 409);
    const next = nextOccurrence(r.nextDate, r.frequency, r.anchorDay ?? undefined);
    const moved = await tx.recurringExpense.updateMany({ where: { id, nextDate: due }, data: { nextDate: next } });
    if (moved.count === 0) throw new AppError("recurring.alreadyBooked", 409);
    if (opts.skip) {
      await audit(tx, actor, "recurring.skip", id, { description: r.description, date: due });
      return { transaction: null, nextDate: next };
    }
    const transaction = await createExpenseTx(tx, actor, {
      date: r.nextDate,
      time: null,
      status: "PAID",
      categoryId: r.categoryId,
      amount: r.amount,
      method: r.method,
      supplierId: r.supplierId,
      description: r.description,
      notes: null,
      restock: [],
      repeat: null,
    });
    return { transaction, nextDate: next };
  });
}
