import "server-only";
import { Prisma, type DebtKind } from "@prisma/client";
import { prisma } from "@/lib/db";
import { addDays, dayStart } from "@/lib/dates";
import { listInclude, toListTx } from "./shared";

/** Open receivables without a due date count as "old" after this many days. */
export const OLD_DEBT_DAYS = 30;

export type OverdueDebt = {
  id: string;
  partyId: string;
  name: string;
  phone: string | null;
  description: string;
  balance: number;
  dueDate: string | null;
  occurredAt: string;
  /** "overdue": past its due date; "old": no due date and older than OLD_DEBT_DAYS. */
  reason: "overdue" | "old";
};

/**
 * Open receivables that need a nudge: past their due date (dueDate < today), or with no due date
 * and recorded more than 30 days ago. Most urgent (oldest due date / occurrence) first. Bounded.
 */
export async function getOverdueReceivables(businessId: string, today: string, limit = 100) {
  const oldBefore = dayStart(addDays(today, -OLD_DEBT_DAYS));
  const where = {
    businessId,
    kind: "RECEIVABLE" as const,
    status: "OPEN" as const,
    clientId: { not: null },
    OR: [{ dueDate: { lt: today } }, { dueDate: null, occurredAt: { lt: oldBefore } }],
  };
  const [rows, agg] = await Promise.all([
    prisma.debt.findMany({
      where,
      select: { id: true, description: true, balance: true, dueDate: true, occurredAt: true, client: { select: { id: true, name: true, phone: true } } },
      orderBy: [{ dueDate: { sort: "asc", nulls: "last" } }, { occurredAt: "asc" }],
      take: limit,
    }),
    prisma.debt.aggregate({ where, _sum: { balance: true }, _count: true }),
  ]);
  const list: OverdueDebt[] = rows.map((d) => ({
    id: d.id,
    partyId: d.client!.id,
    name: d.client!.name,
    phone: d.client!.phone,
    description: d.description,
    balance: d.balance,
    dueDate: d.dueDate,
    occurredAt: d.occurredAt.toISOString(),
    reason: d.dueDate ? "overdue" : "old",
  }));
  return { rows: list, count: agg._count, total: agg._sum.balance ?? 0 };
}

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

export const DEBT_DETAIL_PAGE = 50;

/**
 * One contact's debts (open first, then newest) and payments, each bounded by `limit`
 * ("See more" raises it). Balance and open count come from SQL, not from the loaded rows.
 */
export async function getPartyDebts(businessId: string, kind: DebtKind, partyId: string, limit = DEBT_DETAIL_PAGE) {
  const party =
    kind === "RECEIVABLE"
      ? await prisma.client.findFirst({ where: { id: partyId, businessId } })
      : await prisma.supplier.findFirst({ where: { id: partyId, businessId } });
  if (!party) return null;
  const partyWhere = kind === "RECEIVABLE" ? { clientId: partyId } : { supplierId: partyId };
  const debtWhere = { businessId, kind, ...partyWhere };
  const paymentWhere = { businessId, origin: "DEBT_PAYMENT" as const, ...partyWhere };
  const [debts, debtCount, open, payments, paymentCount] = await Promise.all([
    prisma.debt.findMany({
      where: debtWhere,
      include: { transaction: { select: { id: true, number: true } } },
      orderBy: [{ status: "asc" }, { occurredAt: "desc" }, { id: "desc" }],
      take: limit,
    }),
    prisma.debt.count({ where: debtWhere }),
    prisma.debt.aggregate({ where: { ...debtWhere, status: "OPEN" }, _sum: { balance: true }, _count: true }),
    prisma.transaction.findMany({ where: paymentWhere, include: listInclude, orderBy: [{ occurredAt: "desc" }, { number: "desc" }], take: limit }),
    prisma.transaction.count({ where: paymentWhere }),
  ]);
  return {
    party,
    debts,
    payments: payments.map(toListTx),
    hasMoreDebts: debtCount > debts.length,
    hasMorePayments: paymentCount > payments.length,
    balance: open._sum.balance ?? 0,
    openCount: open._count,
  };
}
