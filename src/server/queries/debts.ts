import "server-only";
import { prisma } from "@/lib/db";
import { addDays, dayStart } from "@/lib/dates";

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
