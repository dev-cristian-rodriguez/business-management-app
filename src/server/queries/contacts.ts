import "server-only";
import type { DebtKind } from "@prisma/client";
import { prisma } from "@/lib/db";
import { listInclude, toListTx, partySelect, type PartyBrief } from "./shared";

/** Credit status of a client: limit (null = none), open receivables and what is left. */
export async function getClientCredit(businessId: string, clientId: string) {
  const c = await prisma.client.findFirst({ where: { id: clientId, businessId }, select: { creditLimit: true } });
  if (!c) return null;
  const open = await prisma.debt.aggregate({ where: { businessId, clientId, kind: "RECEIVABLE", status: "OPEN" }, _sum: { balance: true } });
  const outstanding = open._sum.balance ?? 0;
  return { creditLimit: c.creditLimit, outstanding, available: c.creditLimit == null ? null : Math.max(0, c.creditLimit - outstanding) };
}
export type ClientCredit = NonNullable<Awaited<ReturnType<typeof getClientCredit>>>;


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
