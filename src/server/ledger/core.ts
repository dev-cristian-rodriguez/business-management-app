import "server-only";
import { DEFAULT_LOCALE, type Locale } from "@/i18n/config";
import { Prisma, type StockMovementType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { formatQty } from "@/lib/format";
import { AppError } from "@/lib/http";

export type Tx = Prisma.TransactionClient;
/**
 * Who is acting, and in which business. Every write is scoped by businessId.
 * `locale` (the user's UI language) is used for default text stored in the database.
 */
export type Actor = { businessId: string; userId: string; locale?: Locale };

/** Default text written into records (descriptions, stock notes), per language. */
export const RECORD_TEXT: Record<Locale, { freeSale: string; paymentFrom: (pct: number, name: string) => string; paymentTo: (pct: number, name: string) => string; txDeleted: (n: number) => string }> = {
  en: { freeSale: "Quick sale", paymentFrom: (pct, name) => `(${pct}%) Payment from ${name}`, paymentTo: (pct, name) => `(${pct}%) Payment to ${name}`, txDeleted: (n) => `Transaction #${n} deleted` },
  es: { freeSale: "Venta libre", paymentFrom: (pct, name) => `(${pct}%) Payment de ${name}`, paymentTo: (pct, name) => `(${pct}%) Payment a ${name}`, txDeleted: (n) => `Transacción #${n} eliminada` },
  pt: { freeSale: "Venda avulsa", paymentFrom: (pct, name) => `(${pct}%) Pagamento de ${name}`, paymentTo: (pct, name) => `(${pct}%) Pagamento para ${name}`, txDeleted: (n) => `Transação #${n} excluída` },
};
export const localeOf = (actor: Actor): Locale => actor.locale ?? DEFAULT_LOCALE;

export const TX = { maxWait: 5_000, timeout: 20_000 } as const;
export const SERIALIZABLE = { ...TX, isolationLevel: Prisma.TransactionIsolationLevel.Serializable };

export const isNotFound = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025";
/** Serialization failure / deadlock / write conflict: safe to re-run the whole transaction. */
export const isRetryable = (e: unknown) =>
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
export const num = (d: Prisma.Decimal | number) => (typeof d === "number" ? d : d.toNumber());
/** Exact integer money for a decimal quantity: qty (≤3 decimals) × price. */
export const lineTotal = (qty: number, price: number) => Math.round((Math.round(qty * 1000) * price) / 1000);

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

export async function nextNumber(tx: Tx, businessId: string, field: "txCounter" | "quoteCounter") {
  const b = await tx.business.update({ where: { id: businessId }, data: { [field]: { increment: 1 } }, select: { txCounter: true, quoteCounter: true } });
  return b[field];
}

export function summarize(lines: { name: string; quantity: number }[], locale: Locale) {
  const s = lines.map((l) => `${formatQty(l.quantity, locale)} ${l.name}`).join(", ");
  return s.length > 190 ? `${s.slice(0, 187)}...` : s;
}

export async function assertClient(tx: Tx, businessId: string, id: string | null) {
  if (!id) return null;
  const c = await tx.client.findFirst({ where: { id, businessId }, select: { id: true, name: true } });
  if (!c) throw new AppError("notFound.client", 404);
  return c;
}
export async function assertSupplier(tx: Tx, businessId: string, id: string | null) {
  if (!id) return null;
  const s = await tx.supplier.findFirst({ where: { id, businessId }, select: { id: true, name: true } });
  if (!s) throw new AppError("notFound.supplier", 404);
  return s;
}

/** Guarded stock change + movement log. Negative deltas never push stock below 0. */
export async function moveStock(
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

/** Audit actions recorded in the activity feed. Keep in sync with messages `audit.action.*`. */
export type AuditAction =
  | "sale.create" | "expense.create" | "payment.create" | "transaction.update" | "transaction.delete"
  | "product.create" | "product.update" | "product.delete" | "stock.adjust"
  | "quote.create" | "recurring.create" | "recurring.update" | "recurring.book" | "recurring.skip" | "cash.close"
  | "member.add" | "member.role" | "member.remove" | "business.update" | "category.change"
  | "client.delete" | "supplier.delete" | "account.export"
  | "debt.update";

/**
 * Appends one entry to the business's activity log, inside the same transaction as the change
 * (so a rolled-back write leaves no entry). `data` is a small JSON snapshot for the feed; for
 * deletions it keeps the whole record, so nothing is ever lost without a trace.
 */
export async function audit(db: Tx | typeof prisma, actor: Actor, action: AuditAction, entityId: string | null, data?: Prisma.InputJsonValue) {
  await db.auditLog.create({ data: { businessId: actor.businessId, userId: actor.userId, action, entityId, data: data ?? Prisma.JsonNull } });
}
