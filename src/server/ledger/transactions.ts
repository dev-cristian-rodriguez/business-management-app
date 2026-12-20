import "server-only";
import { Prisma } from "@prisma/client";
import { resolveOccurredAt } from "@/lib/dates";
import { AppError } from "@/lib/http";
import type { TransactionUpdateInput } from "@/lib/validators";
import { Actor, assertClient, assertSupplier, audit, localeOf, moveStock, num, RECORD_TEXT, runTx, SERIALIZABLE } from "./core";
import { assertCategory } from "./recurring";

/**
 * Edits a transaction in place, keeping every derived record consistent:
 * - description / notes / date (also mirrored on its debt)
 * - amount: free sales and expenses without restocked items; a credit's debt keeps what was
 *   already paid (refused if the new amount is lower than that); split payments are refused
 * - payment method (single-payment transactions and payments)
 * - client / supplier (refused when its debt already has payments) and expense category
 * Product sales derive their value from their items: to change them, delete and re-create.
 */
export async function updateTransaction(actor: Actor, id: string, data: TransactionUpdateInput) {
  return runTx(async (tx) => {
    const { businessId } = actor;
    const t = await tx.transaction.findFirst({ where: { id, businessId }, include: { debt: { include: { payments: true } }, payments: true, items: { select: { id: true } } } });
    if (!t) throw new AppError("notFound.transaction", 404);
    const occurredAt = data.date ? resolveOccurredAt(data.date, data.time) : undefined;
    const patch: Prisma.TransactionUncheckedUpdateInput = { description: data.description, notes: data.notes === undefined ? undefined : data.notes, occurredAt };

    // ── amount
    const amountChanged = data.amount !== undefined && data.amount !== t.amount;
    if (amountChanged) {
      const amount = data.amount!;
      if (t.origin === "DEBT_PAYMENT") throw new AppError("transaction.paymentAmountLocked", 409);
      if (t.items.length) throw new AppError("transaction.amountFromProducts", 409);
      if (t.payments.length > 1) throw new AppError("transaction.splitAmount", 409);
      patch.amount = amount;
      patch.subtotal = amount + t.discount;
      if (t.payments[0]) await tx.transactionPayment.update({ where: { id: t.payments[0].id }, data: { amount } });
      if (t.debt) {
        const paid = t.debt.originalAmount - t.debt.balance;
        if (amount < paid) throw new AppError("transaction.alreadyPaidMin", 409, undefined, { amount: paid });
        await tx.debt.update({ where: { id: t.debt.id }, data: { originalAmount: amount, balance: amount - paid, status: amount - paid === 0 ? "PAID" : "OPEN" } });
      }
    }

    // ── payment method
    if (data.method) {
      if (t.status !== "PAID") throw new AppError("transaction.debtHasNoMethod");
      if (t.payments.length > 1) throw new AppError("transaction.splitMethod", 409);
      if (t.payments[0] && t.payments[0].method !== data.method) await tx.transactionPayment.update({ where: { id: t.payments[0].id }, data: { method: data.method } });
      if (t.origin === "DEBT_PAYMENT") await tx.debtPayment.updateMany({ where: { transactionId: t.id }, data: { method: data.method } });
    }

    // ── client / supplier
    const partyField = t.type === "INCOME" ? "clientId" : "supplierId";
    const newParty = data[partyField];
    if (newParty !== undefined && newParty !== t[partyField]) {
      if (t.origin === "DEBT_PAYMENT") throw new AppError("transaction.paymentContactLocked", 409);
      if (t.debt && t.debt.payments.length) throw new AppError("transaction.debtContactLocked", 409);
      if (t.debt && !newParty) throw new AppError(t.type === "INCOME" ? "transaction.creditSaleNeedsClient" : "transaction.debtNeedsSupplier");
      if (newParty) await (t.type === "INCOME" ? assertClient(tx, businessId, newParty) : assertSupplier(tx, businessId, newParty));
      patch[partyField] = newParty;
      if (t.debt) await tx.debt.update({ where: { id: t.debt.id }, data: { [partyField]: newParty } });
    }

    // ── expense category
    if (data.categoryId && data.categoryId !== t.categoryId) {
      if (t.type !== "EXPENSE") throw new AppError("transaction.categoryOnlyExpenses");
      await assertCategory(tx, businessId, data.categoryId);
      patch.categoryId = data.categoryId;
    }

    const updated = await tx.transaction.update({ where: { id }, data: patch });
    const before = { description: t.description, amount: t.amount, occurredAt: t.occurredAt.toISOString(), notes: t.notes, clientId: t.clientId, supplierId: t.supplierId, categoryId: t.categoryId, method: t.payments[0]?.method ?? null };
    const after = { description: updated.description, amount: updated.amount, occurredAt: updated.occurredAt.toISOString(), notes: updated.notes, clientId: updated.clientId, supplierId: updated.supplierId, categoryId: updated.categoryId, method: data.method ?? before.method };
    const changes = Object.fromEntries(Object.entries(after).filter(([k, v]) => before[k as keyof typeof before] !== v).map(([k, v]) => [k, { from: before[k as keyof typeof before], to: v }]));
    if (Object.keys(changes).length) await audit(tx, actor, "transaction.update", id, { number: t.number, changes });
    if (t.debt && (data.description || occurredAt)) await tx.debt.update({ where: { id: t.debt.id }, data: { description: data.description, occurredAt } });
    return updated;
  });
}

/**
 * Deletes a transaction and reverses every side effect:
 * sale → stock returned; purchase → stock removed; payment → debt balances restored;
 * credit sale/expense → its debt removed (refused while it still has payments).
 */
export async function deleteTransaction(actor: Actor, id: string) {
  return runTx(async (tx) => {
    const t = await tx.transaction.findFirst({
      where: { id, businessId: actor.businessId },
      include: { items: { include: { product: { select: { id: true, name: true, trackStock: true } } } }, debt: { include: { payments: true } }, debtPayments: true, payments: true, client: { select: { name: true } }, supplier: { select: { name: true } } },
    });
    if (!t) throw new AppError("notFound.transaction", 404);
    if (t.debt && t.debt.payments.length > 0) throw new AppError("debt.hasPayments", 409);

    if (t.origin === "DEBT_PAYMENT") {
      for (const p of t.debtPayments) {
        await tx.debt.update({ where: { id: p.debtId }, data: { balance: { increment: p.amount }, status: "OPEN" } });
      }
    }
    for (const it of t.items) {
      if (!it.product || !it.product.trackStock) continue;
      const q = num(it.quantity);
      if (t.origin === "SALE") await moveStock(tx, actor, it.product, q, "SALE_REVERSAL", null, RECORD_TEXT[localeOf(actor)].txDeleted(t.number));
      if (t.origin === "EXPENSE") await moveStock(tx, actor, it.product, -q, "PURCHASE_REVERSAL", null, RECORD_TEXT[localeOf(actor)].txDeleted(t.number));
    }
    await tx.quote.updateMany({ where: { saleId: t.id }, data: { status: "OPEN", saleId: null } });
    // Keep a full snapshot before the cascade removes it: deletions are always traceable.
    await audit(tx, actor, "transaction.delete", t.id, {
      number: t.number, amount: t.amount, type: t.type, origin: t.origin, status: t.status, description: t.description,
      occurredAt: t.occurredAt.toISOString(), notes: t.notes, party: t.client?.name ?? t.supplier?.name ?? null,
      items: t.items.map((i) => ({ name: i.name, quantity: num(i.quantity), unitPrice: i.unitPrice, subtotal: i.subtotal })),
      payments: t.payments.map((p) => ({ method: p.method, amount: p.amount })),
    });
    await tx.transaction.delete({ where: { id: t.id } }); // cascades items, payments, debt, debt payments
    return { number: t.number };
  }, SERIALIZABLE);
}
