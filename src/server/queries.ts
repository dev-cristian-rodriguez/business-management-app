import "server-only";
import { getTranslations } from "next-intl/server";
import { Prisma, type DebtKind, type PaymentMethod, type TransactionType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { cashSummary } from "./ledger";
import { addDays, dayEnd, dayStart } from "@/lib/dates";

const n = (d: Prisma.Decimal | number | null | undefined) => (d == null ? 0 : typeof d === "number" ? d : d.toNumber());

/** Credit transactions live in Deudas until paid; Balance counts PAID only. */
export const countsInBalance = (t: { status: string }) => t.status === "PAID";

// ───────────── Products ─────────────
const productSelect = {
  id: true,
  name: true,
  description: true,
  sku: true,
  category: true,
  unit: true,
  trackStock: true,
  salePrice: true,
  costPrice: true,
  stockQty: true,
  lowStockThreshold: true,
  imageId: true,
  favorite: true,
  taxRate: true,
  updatedAt: true,
} satisfies Prisma.ProductSelect;
type RawProduct = Prisma.ProductGetPayload<{ select: typeof productSelect }>;
export function toProduct(p: RawProduct) {
  return { ...p, stockQty: n(p.stockQty), lowStockThreshold: n(p.lowStockThreshold), updatedAt: p.updatedAt.toISOString() };
}
export type ProductDTO = ReturnType<typeof toProduct>;
export const isLow = (p: { trackStock: boolean; stockQty: number; lowStockThreshold: number }) => p.trackStock && p.stockQty <= p.lowStockThreshold;

export const PRODUCT_PAGE = 40;

export type ProductSearch = {
  q?: string;
  /** Page size (1–100). */
  limit?: number;
  /** Opaque cursor from a previous page (an offset; fine for catalog sizes). */
  cursor?: string | null;
  favorites?: boolean;
  lowStock?: boolean;
  /** Only stock-tracked products (restock picker). */
  tracked?: boolean;
  /** Exact code (barcode) lookup; ignores the other filters. */
  sku?: string;
};
export type ProductPage = { items: ProductDTO[]; nextCursor: string | null };

/**
 * Paged product search for the sale / quote / expense flows: favorites first, then by name.
 * Name matching uses ILIKE (served by the pg_trgm index); a query that equals a product code
 * puts that product first on the first page, so typing a barcode surfaces it.
 */
export async function searchProducts(businessId: string, opts: ProductSearch = {}): Promise<ProductPage> {
  const take = Math.min(100, Math.max(1, Math.trunc(opts.limit ?? PRODUCT_PAGE)));
  if (opts.sku) {
    const rows = await prisma.product.findMany({ where: { businessId, sku: { equals: opts.sku, mode: "insensitive" } }, select: productSelect, orderBy: { name: "asc" }, take });
    return { items: rows.map(toProduct), nextCursor: null };
  }
  const offset = Math.max(0, Number.parseInt(opts.cursor ?? "0", 10) || 0);
  const q = opts.q?.trim() ?? "";
  const where: Prisma.ProductWhereInput = {
    businessId,
    ...(opts.tracked ? { trackStock: true } : {}),
    ...(opts.favorites ? { favorite: true } : {}),
    ...(opts.lowStock ? { trackStock: true, stockQty: { lte: prisma.product.fields.lowStockThreshold } } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { equals: q, mode: "insensitive" } }] } : {}),
  };
  const [rows, exact] = await Promise.all([
    // One extra row tells whether there is a next page without a COUNT.
    prisma.product.findMany({ where, select: productSelect, orderBy: [{ favorite: "desc" }, { name: "asc" }, { id: "asc" }], skip: offset, take: take + 1 }),
    q && offset === 0 ? prisma.product.findFirst({ where: { ...where, sku: { equals: q, mode: "insensitive" } }, select: productSelect }) : null,
  ]);
  const page = rows.slice(0, take);
  const items = exact ? [exact, ...page.filter((p) => p.id !== exact.id)] : page;
  return { items: items.map(toProduct), nextCursor: rows.length > take ? String(offset + take) : null };
}

/** Specific products (e.g. the lines of a quote being converted), scoped to the business. */
export async function getProductsByIds(businessId: string, ids: string[]) {
  if (!ids.length) return [];
  const rows = await prisma.product.findMany({ where: { businessId, id: { in: ids } }, select: productSelect });
  return rows.map(toProduct);
}

/** Categories for the expense flow; restock products are searched on demand. */
export async function getExpenseLookups(businessId: string) {
  const [categories, stockable] = await Promise.all([
    prisma.expenseCategory.findMany({ where: { businessId, archived: false }, select: { id: true, name: true, icon: true, isPurchase: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    prisma.product.count({ where: { businessId, trackStock: true } }),
  ]);
  return { categories, hasStockable: stockable > 0 };
}
export type ExpenseLookups = Awaited<ReturnType<typeof getExpenseLookups>>;

/** Credit status of a client: limit (null = none), open receivables and what is left. */
export async function getClientCredit(businessId: string, clientId: string) {
  const c = await prisma.client.findFirst({ where: { id: clientId, businessId }, select: { creditLimit: true } });
  if (!c) return null;
  const open = await prisma.debt.aggregate({ where: { businessId, clientId, kind: "RECEIVABLE", status: "OPEN" }, _sum: { balance: true } });
  const outstanding = open._sum.balance ?? 0;
  return { creditLimit: c.creditLimit, outstanding, available: c.creditLimit == null ? null : Math.max(0, c.creditLimit - outstanding) };
}
export type ClientCredit = NonNullable<Awaited<ReturnType<typeof getClientCredit>>>;

export type PartyBrief = { id: string; name: string; phone: string | null };
const partySelect = { id: true, name: true, phone: true } as const;

/** One client/supplier (for pre-selecting a picker), scoped to the business. */
export async function getPartyBrief(businessId: string, kind: "client" | "supplier", id: string | undefined | null): Promise<PartyBrief | null> {
  if (!id) return null;
  const where = { id, businessId };
  return kind === "client" ? prisma.client.findFirst({ where, select: partySelect }) : prisma.supplier.findFirst({ where, select: partySelect });
}

/** Server-side picker search (bounded), so pickers scale to thousands of contacts. */
export async function searchParties(businessId: string, kind: "client" | "supplier", q: string, take = 30): Promise<PartyBrief[]> {
  const where = { businessId, ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q } }] } : {}) };
  const orderBy = q ? { name: "asc" as const } : { updatedAt: "desc" as const };
  return kind === "client"
    ? prisma.client.findMany({ where, select: partySelect, orderBy, take })
    : prisma.supplier.findMany({ where, select: partySelect, orderBy, take });
}

// ───────────── Transactions ─────────────
const listInclude = {
  client: { select: { id: true, name: true } },
  supplier: { select: { id: true, name: true } },
  category: { select: { id: true, name: true, icon: true } },
  payments: { select: { method: true, amount: true } },
  debt: { select: { status: true, balance: true } },
} satisfies Prisma.TransactionInclude;
type RawListTx = Prisma.TransactionGetPayload<{ include: typeof listInclude }>;
function toListTx(t: RawListTx) {
  return {
    id: t.id,
    number: t.number,
    type: t.type,
    origin: t.origin,
    status: t.status,
    occurredAt: t.occurredAt.toISOString(),
    amount: t.amount,
    description: t.description,
    client: t.client,
    supplier: t.supplier,
    category: t.category,
    methods: [...new Set(t.payments.map((p) => p.method))] as PaymentMethod[],
    debt: t.debt,
  };
}
export type ListTx = ReturnType<typeof toListTx>;

async function txInRange(businessId: string, from: string, to: string, extra: Prisma.TransactionWhereInput = {}, take?: number) {
  const rows = await prisma.transaction.findMany({
    where: { businessId, occurredAt: { gte: dayStart(from), lt: dayEnd(to) }, ...extra },
    include: listInclude,
    orderBy: [{ occurredAt: "desc" }, { number: "desc" }],
    take,
  });
  return rows.map(toListTx);
}

/** Period totals computed in the database (cash basis: PAID only). */
export async function getBalanceTotals(businessId: string, from: string, to: string) {
  const g = await prisma.transaction.groupBy({
    by: ["type"],
    where: { businessId, status: "PAID", occurredAt: { gte: dayStart(from), lt: dayEnd(to) } },
    _sum: { amount: true },
  });
  const totalIncome = g.find((x) => x.type === "INCOME")?._sum.amount ?? 0;
  const totalExpense = g.find((x) => x.type === "EXPENSE")?._sum.amount ?? 0;
  return { totalIncome, totalExpense, balance: totalIncome - totalExpense };
}

export const BALANCE_PAGE = 50;

/** One tab of the Balance list, newest first, bounded by `limit` (the page asks for more). */
export async function getBalanceList(businessId: string, from: string, to: string, type: TransactionType, limit = BALANCE_PAGE) {
  const [rows, count] = await Promise.all([
    txInRange(businessId, from, to, { type }, limit),
    prisma.transaction.count({ where: { businessId, type, occurredAt: { gte: dayStart(from), lt: dayEnd(to) } } }),
  ]);
  return { items: rows, count, hasMore: count > rows.length };
}

/** Full period (both types) — used by the CSV export only. */
export async function getBalance(businessId: string, from: string, to: string) {
  const [all, totals] = await Promise.all([txInRange(businessId, from, to), getBalanceTotals(businessId, from, to)]);
  return { income: all.filter((t) => t.type === "INCOME"), expense: all.filter((t) => t.type === "EXPENSE"), ...totals };
}

/** "Ver Balance": breakdowns for the period. */
export async function getBalanceReport(businessId: string, from: string, to: string) {
  const range = { gte: dayStart(from), lt: dayEnd(to) };
  const [payments, expenses, saleItems, sales] = await Promise.all([
    prisma.transactionPayment.groupBy({
      by: ["method"],
      where: { transaction: { businessId, type: "INCOME", status: "PAID", occurredAt: range } },
      _sum: { amount: true },
    }),
    prisma.transaction.groupBy({ by: ["categoryId"], where: { businessId, type: "EXPENSE", status: "PAID", occurredAt: range }, _sum: { amount: true } }),
    prisma.transactionItem.findMany({
      where: { transaction: { businessId, origin: "SALE", occurredAt: range } },
      select: { name: true, productId: true, quantity: true, subtotal: true, unitCost: true, unit: true },
    }),
    prisma.transaction.aggregate({ where: { businessId, origin: { in: ["SALE", "FREE_SALE"] }, occurredAt: range }, _sum: { amount: true, discount: true }, _count: true }),
  ]);
  const [categories, t] = await Promise.all([
    prisma.expenseCategory.findMany({ where: { businessId }, select: { id: true, name: true, icon: true } }),
    getTranslations("exports"),
  ]);
  const catById = new Map(categories.map((c) => [c.id, c]));

  const top = new Map<string, { name: string; unit: string; qty: number; revenue: number; cost: number }>();
  for (const it of saleItems) {
    const key = it.productId ?? it.name;
    const row = top.get(key) ?? { name: it.name, unit: it.unit, qty: 0, revenue: 0, cost: 0 };
    row.qty += n(it.quantity);
    row.revenue += it.subtotal;
    row.cost += Math.round(n(it.quantity) * it.unitCost);
    top.set(key, row);
  }
  const products = [...top.values()].sort((a, b) => b.revenue - a.revenue);
  const grossProfit = products.reduce((s, p) => s + p.revenue - p.cost, 0) - (sales._sum.discount ?? 0);

  return {
    byMethod: payments.map((p) => ({ method: p.method, amount: p._sum.amount ?? 0 })).sort((a, b) => b.amount - a.amount),
    byCategory: expenses
      .map((e) => ({ name: (e.categoryId && catById.get(e.categoryId)?.name) || t("uncategorized"), icon: (e.categoryId && catById.get(e.categoryId)?.icon) || "receipt", amount: e._sum.amount ?? 0 }))
      .sort((a, b) => b.amount - a.amount),
    topProducts: products.slice(0, 8),
    salesCount: sales._count,
    salesTotal: sales._sum.amount ?? 0,
    grossProfit,
  };
}

export async function getTransaction(businessId: string, id: string) {
  const t = await prisma.transaction.findFirst({
    where: { id, businessId },
    include: {
      client: { select: { id: true, name: true, phone: true } },
      supplier: { select: { id: true, name: true, phone: true } },
      category: { select: { name: true, icon: true } },
      createdBy: { select: { name: true } },
      items: { include: { product: { select: { imageId: true } } } },
      payments: true,
      debt: { include: { payments: { orderBy: { occurredAt: "desc" } } } },
      debtPayments: { include: { debt: { select: { description: true, transaction: { select: { id: true, number: true } } } } } },
      quote: { select: { id: true, number: true } },
    },
  });
  if (!t) return null;
  const items = t.items.map((i) => ({ ...i, quantity: n(i.quantity), imageId: i.product?.imageId ?? null }));
  const profit = t.origin === "SALE" ? items.reduce((s, i) => s + i.subtotal - Math.round(i.quantity * i.unitCost), 0) - t.discount : null;
  return { ...t, items, profit };
}
export type TransactionDetail = NonNullable<Awaited<ReturnType<typeof getTransaction>>>;

// ───────────── Debts ─────────────
export type DebtRow = { partyId: string; name: string; phone: string | null; balance: number; openCount: number; lastMovement: string | null };

/**
 * Debts list: one row per contact, aggregated in SQL (contacts with open debts first,
 * then recently settled ones). Bounded so years of history don't slow the page.
 */
export async function getDebtSummary(businessId: string, kind: DebtKind, limit = 300) {
  const party = kind === "RECEIVABLE" ? Prisma.sql`"Client"` : Prisma.sql`"Supplier"`;
  const fk = kind === "RECEIVABLE" ? Prisma.sql`d."clientId"` : Prisma.sql`d."supplierId"`;
  const [rows, totals] = await Promise.all([
    prisma.$queryRaw<{ partyId: string; name: string; phone: string | null; balance: number; openCount: number; lastMovement: Date | null }[]>`
      SELECT p.id AS "partyId", p.name, p.phone,
             COALESCE(SUM(d.balance) FILTER (WHERE d.status = 'OPEN'), 0)::int AS balance,
             (COUNT(*) FILTER (WHERE d.status = 'OPEN'))::int AS "openCount",
             GREATEST(MAX(d."occurredAt"), MAX(dp.last)) AS "lastMovement"
        FROM "Debt" d
        JOIN ${party} p ON p.id = ${fk}
        LEFT JOIN (SELECT "debtId", MAX("occurredAt") AS last FROM "DebtPayment" GROUP BY "debtId") dp ON dp."debtId" = d.id
       WHERE d."businessId" = ${businessId} AND d.kind = ${kind}::"DebtKind"
       GROUP BY p.id, p.name, p.phone
       ORDER BY (COALESCE(SUM(d.balance) FILTER (WHERE d.status = 'OPEN'), 0) > 0) DESC,
                balance DESC, "lastMovement" DESC NULLS LAST
       LIMIT ${limit}`,
    prisma.$queryRaw<{ total: number; openDebts: number; activeParties: number }[]>`
      SELECT COALESCE(SUM(balance), 0)::int AS total, COUNT(*)::int AS "openDebts",
             COUNT(DISTINCT COALESCE("clientId", "supplierId"))::int AS "activeParties"
        FROM "Debt"
       WHERE "businessId" = ${businessId} AND kind = ${kind}::"DebtKind" AND status = 'OPEN'`,
  ]);
  const list: DebtRow[] = rows.map((r) => ({ ...r, lastMovement: r.lastMovement ? new Date(r.lastMovement).toISOString() : null }));
  return { rows: list, ...totals[0] };
}

export async function getPartyDebts(businessId: string, kind: DebtKind, partyId: string) {
  const party =
    kind === "RECEIVABLE"
      ? await prisma.client.findFirst({ where: { id: partyId, businessId } })
      : await prisma.supplier.findFirst({ where: { id: partyId, businessId } });
  if (!party) return null;
  const partyWhere = kind === "RECEIVABLE" ? { clientId: partyId } : { supplierId: partyId };
  const [debts, payments] = await Promise.all([
    prisma.debt.findMany({
      where: { businessId, kind, ...partyWhere },
      include: { transaction: { select: { id: true, number: true } } },
      orderBy: [{ status: "asc" }, { occurredAt: "desc" }],
    }),
    prisma.transaction.findMany({ where: { businessId, origin: "DEBT_PAYMENT", ...partyWhere }, include: listInclude, orderBy: { occurredAt: "desc" } }),
  ]);
  const open = debts.filter((d) => d.status === "OPEN");
  return { party, debts, payments: payments.map(toListTx), balance: open.reduce((s, d) => s + d.balance, 0), openCount: open.length };
}

// ───────────── Inventory ─────────────
export type InventorySort = "name" | "stock" | "price" | "recent";

export const INVENTORY_PAGE = 60;

/** Inventory list filtered, sorted and paged in the database; totals computed in SQL. */
export async function getInventory(businessId: string, opts: { low: boolean; q: string; sort: InventorySort; limit?: number }) {
  const limit = opts.limit ?? INVENTORY_PAGE;
  const lowWhere: Prisma.ProductWhereInput = { trackStock: true, stockQty: { lte: prisma.product.fields.lowStockThreshold } };
  const contains = { contains: opts.q, mode: "insensitive" as const };
  const where: Prisma.ProductWhereInput = {
    businessId,
    ...(opts.low ? lowWhere : {}),
    ...(opts.q ? { OR: [{ name: contains }, { sku: contains }, { category: contains }] } : {}),
  };
  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    opts.sort === "recent" ? [{ updatedAt: "desc" }] : opts.sort === "price" ? [{ salePrice: "desc" }] : opts.sort === "stock" ? [{ trackStock: "desc" }, { stockQty: "asc" }, { name: "asc" }] : [{ name: "asc" }];
  const [rows, matching, totalRefs, lowCount, cost] = await Promise.all([
    prisma.product.findMany({ where, select: productSelect, orderBy, take: limit }),
    prisma.product.count({ where }),
    prisma.product.count({ where: { businessId } }),
    prisma.product.count({ where: { businessId, ...lowWhere } }),
    prisma.$queryRaw<{ total: number }[]>`SELECT COALESCE(ROUND(SUM("costPrice" * "stockQty")), 0)::int AS total FROM "Product" WHERE "businessId" = ${businessId} AND "trackStock"`,
  ]);
  return { products: rows.map(toProduct), matching, hasMore: matching > rows.length, totalRefs, lowCount, totalCost: cost[0]?.total ?? 0 };
}

export async function getProductHistory(businessId: string, productId: string) {
  const product = await prisma.product.findFirst({ where: { id: productId, businessId }, select: productSelect });
  if (!product) return null;
  const movements = await prisma.stockMovement.findMany({
    where: { productId, businessId },
    include: { user: { select: { name: true } }, transaction: { select: { id: true, number: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  return { product: toProduct(product), movements: movements.map((m) => ({ ...m, quantity: n(m.quantity), stockAfter: n(m.stockAfter) })) };
}

// ───────────── Contacts ─────────────
export const CONTACTS_PAGE = 50;
export const CONTACT_TX_PAGE = 30;

/** Contact list, searched and paged in the database (`limit` grows with "See more"). */
export async function getContacts(businessId: string, kind: "client" | "supplier", q: string, limit = CONTACTS_PAGE) {
  const where = {
    businessId,
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q } }, { note: { contains: q, mode: "insensitive" as const } }, { document: { contains: q } }] } : {}),
  };
  const debtWhere = { kind: (kind === "client" ? "RECEIVABLE" : "PAYABLE") as DebtKind, status: "OPEN" as const };
  const select = { id: true, name: true, phone: true, note: true, email: true, debts: { where: debtWhere, select: { balance: true } } };
  const orderBy = [{ name: "asc" as const }, { id: "asc" as const }];
  const [rows, total, matching] =
    kind === "client"
      ? await Promise.all([prisma.client.findMany({ where, select, orderBy, take: limit }), prisma.client.count({ where: { businessId } }), prisma.client.count({ where })])
      : await Promise.all([prisma.supplier.findMany({ where, select, orderBy, take: limit }), prisma.supplier.count({ where: { businessId } }), prisma.supplier.count({ where })]);
  return { total, matching, hasMore: matching > rows.length, rows: rows.map(({ debts, ...c }) => ({ ...c, balance: debts.reduce((s, d) => s + d.balance, 0) })) };
}

/** Contact header + totals (computed in SQL) + the newest `limit` transactions. */
export async function getContactDetail(businessId: string, kind: "client" | "supplier", id: string, limit = CONTACT_TX_PAGE) {
  const contact = kind === "client" ? await prisma.client.findFirst({ where: { id, businessId } }) : await prisma.supplier.findFirst({ where: { id, businessId } });
  if (!contact) return null;
  const partyWhere = kind === "client" ? { clientId: id } : { supplierId: id };
  const notPayment = { businessId, ...partyWhere, origin: { not: "DEBT_PAYMENT" as const } };
  const [txs, txCount, debts, volume] = await Promise.all([
    prisma.transaction.findMany({ where: { businessId, ...partyWhere }, include: listInclude, orderBy: [{ occurredAt: "desc" }, { number: "desc" }], take: limit }),
    prisma.transaction.count({ where: { businessId, ...partyWhere } }),
    prisma.debt.aggregate({ where: { businessId, status: "OPEN", kind: kind === "client" ? "RECEIVABLE" : "PAYABLE", ...partyWhere }, _sum: { balance: true } }),
    prisma.transaction.aggregate({ where: notPayment, _sum: { amount: true }, _count: true }),
  ]);
  const list = txs.map(toListTx);
  return { contact, transactions: list, hasMore: txCount > list.length, balance: debts._sum.balance ?? 0, volume: volume._sum.amount ?? 0, count: volume._count };
}

// ───────────── Home ─────────────
export async function getHome(businessId: string, today: string) {
  const from = addDays(today, -6);
  const [daily, recent, receivable, payable, lowIds, productCount, monthAgg] = await Promise.all([
    // Daily PAID sums for the last 7 business days (America/Bogota), in SQL.
    prisma.$queryRaw<{ day: string; type: TransactionType; total: number }[]>`
      SELECT to_char(("occurredAt" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD') AS day,
             type, SUM(amount)::int AS total
        FROM "Transaction"
       WHERE "businessId" = ${businessId} AND status = 'PAID'
         AND "occurredAt" >= ${dayStart(from)} AND "occurredAt" < ${dayEnd(today)}
       GROUP BY 1, 2`,
    txInRange(businessId, from, today, {}, 6),
    prisma.debt.aggregate({ where: { businessId, kind: "RECEIVABLE", status: "OPEN" }, _sum: { balance: true }, _count: true }),
    prisma.debt.aggregate({ where: { businessId, kind: "PAYABLE", status: "OPEN" }, _sum: { balance: true }, _count: true }),
    prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Product"
       WHERE "businessId" = ${businessId} AND "trackStock" AND "stockQty" <= "lowStockThreshold"
       ORDER BY ("stockQty" - "lowStockThreshold") ASC, name ASC
       LIMIT 8`,
    prisma.product.count({ where: { businessId } }),
    prisma.transaction.groupBy({
      by: ["type"],
      where: { businessId, status: "PAID", occurredAt: { gte: dayStart(`${today.slice(0, 7)}-01`), lt: dayEnd(today) } },
      _sum: { amount: true },
    }),
  ]);
  const sum = (key: string, type: TransactionType) => daily.find((d) => d.day === key && d.type === type)?.total ?? 0;
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i)).map((key) => ({ key, income: sum(key, "INCOME"), expense: sum(key, "EXPENSE") }));
  const low = lowIds.length ? await prisma.product.findMany({ where: { id: { in: lowIds.map((r) => r.id) } }, select: productSelect }) : [];
  const order = new Map(lowIds.map((r, i) => [r.id, i]));
  return {
    days,
    today: days[6],
    month: {
      income: monthAgg.find((m) => m.type === "INCOME")?._sum.amount ?? 0,
      expense: monthAgg.find((m) => m.type === "EXPENSE")?._sum.amount ?? 0,
    },
    recent,
    receivable: { total: receivable._sum.balance ?? 0, count: receivable._count },
    payable: { total: payable._sum.balance ?? 0, count: payable._count },
    lowStock: low.map(toProduct).sort((a, b) => order.get(a.id)! - order.get(b.id)!),
    productCount,
  };
}

// ───────────── Quotes ─────────────
export async function getQuotes(businessId: string) {
  return prisma.quote.findMany({
    where: { businessId },
    include: { client: { select: { name: true } }, _count: { select: { items: true } } },
    orderBy: { number: "desc" },
  });
}
export async function getQuote(businessId: string, id: string) {
  const q = await prisma.quote.findFirst({
    where: { id, businessId },
    include: { client: true, items: true, createdBy: { select: { name: true } }, sale: { select: { id: true, number: true } }, business: true },
  });
  return q ? { ...q, items: q.items.map((i) => ({ ...i, quantity: n(i.quantity) })) } : null;
}

// ───────────── Search ─────────────
export async function search(businessId: string, q: string) {
  if (!q) return { clients: [], suppliers: [], products: [], transactions: [] };
  const contains = { contains: q, mode: "insensitive" as const };
  const asNumber = /^#?\d+$/.test(q) ? Number(q.replace("#", "")) : null;
  const [clients, suppliers, products, transactions] = await Promise.all([
    prisma.client.findMany({ where: { businessId, OR: [{ name: contains }, { phone: { contains: q } }] }, take: 6, select: { id: true, name: true, phone: true } }),
    prisma.supplier.findMany({ where: { businessId, OR: [{ name: contains }, { phone: { contains: q } }] }, take: 6, select: { id: true, name: true, phone: true } }),
    prisma.product.findMany({ where: { businessId, OR: [{ name: contains }, { sku: contains }] }, take: 6, select: productSelect }),
    prisma.transaction.findMany({
      where: { businessId, OR: [{ description: contains }, ...(asNumber ? [{ number: asNumber }] : [])] },
      include: listInclude,
      orderBy: { occurredAt: "desc" },
      take: 10,
    }),
  ]);
  return { clients, suppliers, products: products.map(toProduct), transactions: transactions.map(toListTx) };
}

// ───────────── Settings ─────────────
export async function getSettings(businessId: string) {
  const [members, categories] = await Promise.all([
    prisma.membership.findMany({ where: { businessId }, include: { user: { select: { id: true, name: true, email: true } } }, orderBy: { createdAt: "asc" } }),
    prisma.expenseCategory.findMany({ where: { businessId }, include: { _count: { select: { transactions: true } } }, orderBy: [{ archived: "asc" }, { sortOrder: "asc" }] }),
  ]);
  return { members, categories };
}

// ───────────── Recurring expenses ─────────────
const recurringInclude = { category: { select: { id: true, name: true, icon: true } }, supplier: { select: { id: true, name: true } } } as const;

export async function getRecurring(businessId: string) {
  return prisma.recurringExpense.findMany({ where: { businessId }, include: recurringInclude, orderBy: [{ active: "desc" }, { nextDate: "asc" }] });
}
export type RecurringRow = Awaited<ReturnType<typeof getRecurring>>[number];

/** Active templates whose next occurrence is today or earlier (shown on Inicio to confirm). */
export async function getDueRecurring(businessId: string, today: string) {
  return prisma.recurringExpense.findMany({ where: { businessId, active: true, nextDate: { lte: today } }, include: recurringInclude, orderBy: { nextDate: "asc" }, take: 10 });
}

// ───────────── Cash register ─────────────
export async function getCashDay(businessId: string, date: string) {
  const [summary, closings, recent] = await Promise.all([
    cashSummary(businessId, date),
    prisma.cashClosing.findMany({ where: { businessId, date }, include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.cashClosing.findMany({ where: { businessId }, include: { user: { select: { name: true } } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], take: 15 }),
  ]);
  const last = await prisma.cashClosing.findFirst({ where: { businessId, date: { lt: date } }, orderBy: [{ date: "desc" }, { createdAt: "desc" }], select: { countedCash: true } });
  return { ...summary, closings, recent, suggestedOpening: last?.countedCash ?? 0 };
}

export async function getExpenseCategories(businessId: string) {
  return prisma.expenseCategory.findMany({ where: { businessId, archived: false }, select: { id: true, name: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
}
