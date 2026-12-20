import "server-only";
import catalogEn from "../../messages/en/catalog.json";
import catalogEs from "../../messages/es/catalog.json";
import catalogPt from "../../messages/pt/catalog.json";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import { Prisma, type DebtKind, type PaymentMethod, type StockMovementType } from "@prisma/client";
import { DEFAULT_EXPENSE_CATEGORIES } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { dayEnd, dayStart, nextOccurrence, resolveOccurredAt } from "@/lib/dates";
import { formatQty } from "@/lib/format";
import { AppError } from "@/lib/http";
import type { CashClosingInput, DebtPaymentInput, ExpenseInput, QuoteInput, RecurringInput, SaleInput, TransactionUpdateInput } from "@/lib/validators";

type Tx = Prisma.TransactionClient;
/**
 * Who is acting, and in which business. Every write is scoped by businessId.
 * `locale` (the user's UI language) is used for default text stored in the database.
 */
export type Actor = { businessId: string; userId: string; locale?: Locale };

/** Default text written into records (descriptions, stock notes), per language. */
const RECORD_TEXT: Record<Locale, { freeSale: string; paymentFrom: (pct: number, name: string) => string; paymentTo: (pct: number, name: string) => string; txDeleted: (n: number) => string }> = {
  en: { freeSale: "Quick sale", paymentFrom: (pct, name) => `(${pct}%) Payment from ${name}`, paymentTo: (pct, name) => `(${pct}%) Payment to ${name}`, txDeleted: (n) => `Transaction #${n} deleted` },
  es: { freeSale: "Venta libre", paymentFrom: (pct, name) => `(${pct}%) Abono de ${name}`, paymentTo: (pct, name) => `(${pct}%) Abono a ${name}`, txDeleted: (n) => `Transacción #${n} eliminada` },
  pt: { freeSale: "Venda avulsa", paymentFrom: (pct, name) => `(${pct}%) Pagamento de ${name}`, paymentTo: (pct, name) => `(${pct}%) Pagamento para ${name}`, txDeleted: (n) => `Transação #${n} excluída` },
};
const localeOf = (actor: Actor): Locale => actor.locale ?? DEFAULT_LOCALE;

const TX = { maxWait: 5_000, timeout: 20_000 } as const;
const SERIALIZABLE = { ...TX, isolationLevel: Prisma.TransactionIsolationLevel.Serializable };

const isNotFound = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025";
/** Serialization failure / deadlock / write conflict: safe to re-run the whole transaction. */
const isRetryable = (e: unknown) =>
  e instanceof Prisma.PrismaClientKnownRequestError && (e.code === "P2034" || (e.code === "P2010" && /40001|40P01/.test(String(e.meta?.code ?? e.message))));

/**
 * Runs an interactive transaction, transparently retrying (with jittered backoff) when
 * Postgres aborts it because of a concurrent write. Business errors (AppError) never retry.
 */
export async function runTx<T>(fn: (tx: Tx) => Promise<T>, opts: typeof TX | typeof SERIALIZABLE = TX, attempts = 4): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await prisma.$transaction(fn, opts);
    } catch (e) {
      if (i >= attempts || !isRetryable(e)) throw e;
      await new Promise((r) => setTimeout(r, 15 * 2 ** i + Math.random() * 40));
    }
  }
}
const num = (d: Prisma.Decimal | number) => (typeof d === "number" ? d : d.toNumber());
/** Exact integer money for a decimal quantity: qty (≤3 decimals) × price. */
const lineTotal = (qty: number, price: number) => Math.round((Math.round(qty * 1000) * price) / 1000);

/**
 * Splits a purchase total across its restocked lines, proportionally to each line's value at
 * the current cost (or to quantity when no costs are known). Integer COP; sums exactly to total.
 */
export function allocatePurchase(total: number, lines: { quantity: number; costPrice: number }[]) {
  if (!lines.length) return [];
  const weights = lines.map((l) => l.quantity * l.costPrice);
  const sum = weights.reduce((a, b) => a + b, 0);
  const w = sum > 0 ? weights : lines.map((l) => l.quantity);
  const W = w.reduce((a, b) => a + b, 0);
  const out = w.map((x) => Math.floor((total * x) / W));
  out[out.length - 1] += total - out.reduce((a, b) => a + b, 0);
  return out;
}

/** Weighted-average unit cost after receiving `qty` units at `unitCost`. */
export function weightedCost(stock: number, cost: number, qty: number, unitCost: number) {
  const before = Math.max(0, stock);
  if (before + qty <= 0) return unitCost;
  return Math.round((before * cost + qty * unitCost) / (before + qty));
}

async function nextNumber(tx: Tx, businessId: string, field: "txCounter" | "quoteCounter") {
  const b = await tx.business.update({ where: { id: businessId }, data: { [field]: { increment: 1 } }, select: { txCounter: true, quoteCounter: true } });
  return b[field];
}

function summarize(lines: { name: string; quantity: number }[], locale: Locale) {
  const s = lines.map((l) => `${formatQty(l.quantity, locale)} ${l.name}`).join(", ");
  return s.length > 190 ? `${s.slice(0, 187)}...` : s;
}

async function assertClient(tx: Tx, businessId: string, id: string | null) {
  if (!id) return null;
  const c = await tx.client.findFirst({ where: { id, businessId }, select: { id: true, name: true } });
  if (!c) throw new AppError("notFound.client", 404);
  return c;
}
async function assertSupplier(tx: Tx, businessId: string, id: string | null) {
  if (!id) return null;
  const s = await tx.supplier.findFirst({ where: { id, businessId }, select: { id: true, name: true } });
  if (!s) throw new AppError("notFound.supplier", 404);
  return s;
}

/** Guarded stock change + movement log. Negative deltas never push stock below 0. */
async function moveStock(
  tx: Tx,
  actor: Actor,
  p: { id: string; name: string },
  delta: number,
  type: StockMovementType,
  transactionId: string | null,
  note?: string | null,
) {
  let updated;
  try {
    updated = await tx.product.update({
      where: { id: p.id, businessId: actor.businessId, ...(delta < 0 ? { stockQty: { gte: -delta } } : {}) },
      data: { stockQty: delta < 0 ? { decrement: -delta } : { increment: delta } },
      select: { stockQty: true },
    });
  } catch (e) {
    if (isNotFound(e)) throw new AppError("stock.insufficient", 409, undefined, { product: p.name });
    throw e;
  }
  await tx.stockMovement.create({
    data: { businessId: actor.businessId, productId: p.id, type, quantity: delta, stockAfter: updated.stockQty, transactionId, userId: actor.userId, note: note ?? null },
  });
  return num(updated.stockQty);
}

// ─────────────────────────── Businesses ───────────────────────────

/** Creates a business owned by `userId`, with default expense categories named in `locale`. */
export async function createBusiness(userId: string, data: { name: string; category: string; phone?: string | null; address?: string | null; taxId?: string | null }, tx?: Tx, locale: Locale = DEFAULT_LOCALE) {
  const names = CATALOG_MESSAGES[locale].defaultCategory as Record<string, string>;
  const run = async (t: Tx) => {
    const business = await t.business.create({
      data: {
        ...data,
        members: { create: { userId, role: "OWNER" } },
        expenseCategories: { create: DEFAULT_EXPENSE_CATEGORIES.map((c, i) => ({ name: names[c.key] ?? c.key, icon: c.icon, isPurchase: !!c.isPurchase, sortOrder: i })) },
      },
    });
    await t.user.update({ where: { id: userId }, data: { activeBusinessId: business.id } });
    return business;
  };
  return tx ? run(tx) : runTx(run);
}

const CATALOG_MESSAGES: Record<Locale, typeof catalogEn> = { en: catalogEn, es: catalogEs, pt: catalogPt };

// ─────────────────────────── Sales ───────────────────────────

/**
 * Sale (products or free): INCOME transaction + split payments, stock decrements
 * (guarded, logged) and a receivable Debt when status = CREDIT. One DB transaction.
 */
export async function createSale(actor: Actor, input: SaleInput) {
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
        items.push({ productId: p.id, name: p.name, unit: p.unit, quantity: line.quantity, unitPrice: line.unitPrice, unitCost: p.costPrice, subtotal: lt });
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
        clientId: client?.id ?? null,
        createdById: actor.userId,
        items: { createMany: { data: items } },
        payments: { createMany: { data: payments } },
      },
    });

    for (const op of stockOps) await moveStock(tx, actor, op.p, -op.qty, "SALE", transaction.id);

    if (input.status === "CREDIT") {
      await tx.debt.create({
        data: { businessId, kind: "RECEIVABLE", description, originalAmount: amount, balance: amount, occurredAt, clientId: client!.id, transactionId: transaction.id },
      });
    }

    if (input.quoteId) {
      const q = await tx.quote.updateMany({ where: { id: input.quoteId, businessId, status: "OPEN" }, data: { status: "CONVERTED", saleId: transaction.id } });
      if (q.count === 0) throw new AppError("quote.alreadyConverted", 409);
    }
    return transaction;
  }, TX);
}

// ─────────────────────────── Expenses ───────────────────────────

export async function createExpense(actor: Actor, input: ExpenseInput) {
  return runTx((tx) => createExpenseTx(tx, actor, input));
}

async function createExpenseTx(tx: Tx, actor: Actor, input: ExpenseInput) {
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
        data: { businessId, kind: "PAYABLE", description, originalAmount: input.amount, balance: input.amount, occurredAt, supplierId: supplier!.id, transactionId: transaction.id },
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
    return transaction;
  }
}

// ─────────────────────────── Debt payments (abonos) ───────────────────────────

/**
 * Applies an abono FIFO over the party's open debts (or to one debt when debtId is given).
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
    return { transaction, remaining: outstanding - amount };
  }, SERIALIZABLE);
}

// ─────────────────────────── Edit / delete ───────────────────────────

/**
 * Edits a transaction in place, keeping every derived record consistent:
 * - description / notes / date (also mirrored on its debt)
 * - amount: free sales and expenses without restocked items; a credit's debt keeps what was
 *   already paid (refused if the new amount is lower than that); split payments are refused
 * - payment method (single-payment transactions and abonos)
 * - client / supplier (refused when its debt already has abonos) and expense category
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
    if (t.debt && (data.description || occurredAt)) await tx.debt.update({ where: { id: t.debt.id }, data: { description: data.description, occurredAt } });
    return updated;
  });
}

/**
 * Deletes a transaction and reverses every side effect:
 * sale → stock returned; purchase → stock removed; abono → debt balances restored;
 * credit sale/expense → its debt removed (refused while it still has abonos).
 */
export async function deleteTransaction(actor: Actor, id: string) {
  return runTx(async (tx) => {
    const t = await tx.transaction.findFirst({
      where: { id, businessId: actor.businessId },
      include: { items: { include: { product: { select: { id: true, name: true, trackStock: true } } } }, debt: { include: { payments: true } }, debtPayments: true },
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
    await tx.transaction.delete({ where: { id: t.id } }); // cascades items, payments, debt, debt payments
    return { number: t.number };
  }, SERIALIZABLE);
}

// ─────────────────────────── Inventory ───────────────────────────

export async function createProduct(actor: Actor, data: Prisma.ProductUncheckedCreateInput & { stockQty?: number }) {
  return runTx(async (tx) => {
    if (data.imageId) {
      const img = await tx.storedFile.findFirst({ where: { id: data.imageId, businessId: actor.businessId, kind: "PRODUCT_IMAGE" } });
      if (!img) throw new AppError("files.invalidImage");
    }
    const product = await tx.product.create({ data: { ...data, businessId: actor.businessId } });
    const qty = Number(data.stockQty ?? 0);
    if (product.trackStock && qty > 0) {
      await tx.stockMovement.create({ data: { businessId: actor.businessId, productId: product.id, type: "INITIAL", quantity: qty, stockAfter: qty, userId: actor.userId } });
    }
    return product;
  }, TX);
}

/** "Actualizar unidades": set absolute stock, with optimistic check against what the user saw. */
export async function adjustStock(actor: Actor, productId: string, input: { quantity: number; expected: number; note: string | null }) {
  return runTx(async (tx) => {
    const p = await tx.product.findFirst({ where: { id: productId, businessId: actor.businessId } });
    if (!p) throw new AppError("notFound.product", 404);
    if (!p.trackStock) throw new AppError("stock.notTracked");
    const current = num(p.stockQty);
    if (Math.round(current * 1000) !== Math.round(input.expected * 1000)) {
      throw new AppError("stock.changed", 409, undefined, { qty: formatQty(current, localeOf(actor)) });
    }
    const delta = Math.round((input.quantity - current) * 1000) / 1000;
    if (delta === 0) return { stockQty: current };
    const after = await moveStock(tx, actor, p, delta, "ADJUSTMENT", null, input.note);
    return { stockQty: after };
  }, SERIALIZABLE);
}

// ─────────────────────────── Quotes ───────────────────────────

export async function createQuote(actor: Actor, input: QuoteInput) {
  return runTx(async (tx) => {
    const { businessId } = actor;
    const client = await assertClient(tx, businessId, input.clientId);
    const products = await tx.product.findMany({ where: { businessId, id: { in: input.items.map((i) => i.productId) } } });
    const byId = new Map(products.map((p) => [p.id, p]));
    const items = input.items.map((l) => {
      const p = byId.get(l.productId);
      if (!p) throw new AppError("notFound.productGone", 404);
      return { productId: p.id, name: p.name, unit: p.unit, quantity: l.quantity, unitPrice: l.unitPrice, subtotal: lineTotal(l.quantity, l.unitPrice) };
    });
    const subtotal = items.reduce((s, i) => s + i.subtotal, 0);
    if (input.discount > subtotal) throw new AppError("sale.discountExceedsSubtotal");
    const number = await nextNumber(tx, businessId, "quoteCounter");
    return tx.quote.create({
      data: {
        businessId,
        number,
        clientId: client?.id ?? null,
        subtotal,
        discount: input.discount,
        total: subtotal - input.discount,
        notes: input.notes,
        validUntil: input.validUntil ? resolveOccurredAt(input.validUntil, "23:59") : null,
        createdById: actor.userId,
        items: { createMany: { data: items } },
      },
    });
  }, TX);
}

// ─────────────────────────── Recurring expenses ───────────────────────────

async function assertCategory(tx: Tx, businessId: string, id: string) {
  const c = await tx.expenseCategory.findFirst({ where: { id, businessId }, select: { id: true } });
  if (!c) throw new AppError("notFound.category", 404);
}

export async function createRecurring(actor: Actor, input: RecurringInput) {
  return runTx(async (tx) => {
    await assertCategory(tx, actor.businessId, input.categoryId);
    await assertSupplier(tx, actor.businessId, input.supplierId);
    return tx.recurringExpense.create({
      data: { ...input, businessId: actor.businessId, anchorDay: input.frequency === "MONTHLY" ? Number(input.nextDate.slice(8, 10)) : null },
    });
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
    return tx.recurringExpense.update({
      where: { id },
      data: { ...input, anchorDay: frequency === "MONTHLY" ? (input.nextDate ? Number(nextDate.slice(8, 10)) : (r.anchorDay ?? Number(nextDate.slice(8, 10)))) : null },
    });
  });
}

/**
 * Books the due occurrence as a normal PAID expense and advances `nextDate`. The guarded update
 * (`where nextDate = seen`) makes a double tap / two devices book it only once.
 */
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
    if (opts.skip) return { transaction: null, nextDate: next };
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

// ─────────────────────────── Cash register closing ───────────────────────────

/** Cash movements of one business day: everything PAID with method CASH (sales, expenses, abonos). */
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
    return tx.cashClosing.create({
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
  });
}
