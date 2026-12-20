import "server-only";
import { type DebtKind } from "@prisma/client";
import { resolveOccurredAt } from "@/lib/dates";
import { AppError } from "@/lib/http";
import type { DebtPaymentInput } from "@/lib/validators";
import { Actor, assertClient, assertSupplier, audit, isNotFound, localeOf, nextNumber, RECORD_TEXT, runTx, SERIALIZABLE } from "./core";

/**
 * Applies a payment FIFO over the party's open debts (or to one debt when debtId is given).
 * Writes one PAID transaction so the money shows in Balance. Serializable isolation +
 * guarded decrements prevent over-payment under concurrency.
 */
export async function recordDebtPayment(actor: Actor, input: DebtPaymentInput) {
  return runTx(async (tx) => {
    const { businessId } = actor;
    const kind: DebtKind = input.kind;
    const party = kind === "RECEIVABLE" ? await assertClient(tx, businessId, input.partyId) : await assertSupplier(tx, businessId, input.partyId);
    if (!party) throw new AppError("notFound.contact", 404);

    const debts = await tx.debt.findMany({
      where: {
        businessId,
        kind,
        status: "OPEN",
        ...(kind === "RECEIVABLE" ? { clientId: party.id } : { supplierId: party.id }),
        ...(input.debtId ? { id: input.debtId } : {}),
      },
      orderBy: [{ occurredAt: "asc" }, { createdAt: "asc" }],
      include: { transaction: { select: { categoryId: true } } },
    });
    const outstanding = debts.reduce((s, d) => s + d.balance, 0);
    if (outstanding <= 0) throw new AppError("debt.noneOpen", 409);

    const amount = input.settle ? outstanding : input.amount;
    if (amount > outstanding) throw new AppError("debt.paymentExceeds", 409, undefined, { amount, amountOutstanding: outstanding });

    const occurredAt = resolveOccurredAt(input.date);
    const pct = Math.round((amount / outstanding) * 100);
    const number = await nextNumber(tx, businessId, "txCounter");
    const transaction = await tx.transaction.create({
      data: {
        businessId,
        number,
        type: kind === "RECEIVABLE" ? "INCOME" : "EXPENSE",
        origin: "DEBT_PAYMENT",
        status: "PAID",
        occurredAt,
        subtotal: amount,
        amount,
        description: kind === "RECEIVABLE" ? RECORD_TEXT[localeOf(actor)].paymentFrom(pct, party.name) : RECORD_TEXT[localeOf(actor)].paymentTo(pct, party.name),
        notes: input.note,
        categoryId: kind === "PAYABLE" ? (debts[0]?.transaction?.categoryId ?? null) : null,
        ...(kind === "RECEIVABLE" ? { clientId: party.id } : { supplierId: party.id }),
        createdById: actor.userId,
        payments: { create: { method: input.method, amount } },
      },
    });

    let remaining = amount;
    for (const d of debts) {
      if (remaining <= 0) break;
      const applied = Math.min(remaining, d.balance);
      try {
        await tx.debt.update({
          where: { id: d.id, balance: { gte: applied } },
          data: { balance: { decrement: applied }, status: d.balance - applied === 0 ? "PAID" : "OPEN" },
        });
      } catch (e) {
        if (isNotFound(e)) throw new AppError("debt.changedDuringPayment", 409);
        throw e;
      }
      await tx.debtPayment.create({ data: { debtId: d.id, amount: applied, method: input.method, occurredAt, note: input.note, transactionId: transaction.id } });
      remaining -= applied;
    }
    await audit(tx, actor, "payment.create", transaction.id, { number: transaction.number, amount, description: transaction.description });
    return { transaction, remaining: outstanding - amount };
  }, SERIALIZABLE);
}
