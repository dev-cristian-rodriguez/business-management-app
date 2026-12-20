import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { dayEnd, dayStart } from "@/lib/dates";

/** Filter groups of the activity feed (URL `?grupo=`); labels: messages `audit.group.<key>`. */
export const AUDIT_GROUPS = {
  money: ["sale.create", "expense.create", "payment.create", "transaction.update", "transaction.delete", "quote.create", "recurring.create", "recurring.update", "recurring.book", "recurring.skip", "cash.close"],
  deletions: ["transaction.delete", "product.delete", "member.remove", "client.delete", "supplier.delete"],
  inventory: ["product.create", "product.update", "product.delete", "stock.adjust"],
  team: ["member.add", "member.role", "member.remove", "business.update", "category.change", "account.export"],
} as const;
export type AuditGroup = keyof typeof AUDIT_GROUPS;
export const isAuditGroup = (v: unknown): v is AuditGroup => typeof v === "string" && Object.hasOwn(AUDIT_GROUPS, v);

export const AUDIT_PAGE = 50;

export type AuditFilters = { group?: AuditGroup; userId?: string; from?: string; to?: string; limit: number };
export type AuditEntry = { id: string; action: string; entityId: string | null; data: Prisma.JsonValue; createdAt: Date; user: { id: string; name: string } | null };

/** Newest-first page of the business's activity log. `from`/`to` are inclusive Bogotá date keys. */
export async function getAuditFeed(businessId: string, f: AuditFilters): Promise<{ items: AuditEntry[]; hasMore: boolean }> {
  const where: Prisma.AuditLogWhereInput = {
    businessId,
    ...(f.group ? { action: { in: [...AUDIT_GROUPS[f.group]] } } : {}),
    ...(f.userId ? { userId: f.userId } : {}),
    ...(f.from || f.to ? { createdAt: { ...(f.from ? { gte: dayStart(f.from) } : {}), ...(f.to ? { lt: dayEnd(f.to) } : {}) } } : {}),
  };
  const rows = await prisma.auditLog.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: f.limit + 1,
    select: { id: true, action: true, entityId: true, data: true, createdAt: true, user: { select: { id: true, name: true } } },
  });
  return { items: rows.slice(0, f.limit), hasMore: rows.length > f.limit };
}

/** People who appear in the log (current and former members), for the member filter. */
export async function getAuditActors(businessId: string): Promise<{ id: string; name: string }[]> {
  const ids = await prisma.auditLog.groupBy({ by: ["userId"], where: { businessId, userId: { not: null } } });
  const userIds = ids.map((r) => r.userId).filter((v): v is string => !!v);
  if (!userIds.length) return [];
  return prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, name: true }, orderBy: { name: "asc" } });
}
