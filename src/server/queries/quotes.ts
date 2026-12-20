import "server-only";
import { prisma } from "@/lib/db";
import { n } from "./shared";

export const QUOTES_PAGE = 50;

/** Newest quotes first, bounded by `limit` ("See more" raises it). */
export async function getQuotes(businessId: string, limit = QUOTES_PAGE) {
  const [rows, total] = await Promise.all([
    prisma.quote.findMany({
      where: { businessId },
      include: { client: { select: { name: true } }, _count: { select: { items: true } } },
      orderBy: { number: "desc" },
      take: limit,
    }),
    prisma.quote.count({ where: { businessId } }),
  ]);
  return { quotes: rows, hasMore: total > rows.length };
}
export async function getQuote(businessId: string, id: string) {
  const q = await prisma.quote.findFirst({
    where: { id, businessId },
    include: { client: true, items: true, createdBy: { select: { name: true } }, sale: { select: { id: true, number: true } }, business: true },
  });
  return q ? { ...q, items: q.items.map((i) => ({ ...i, quantity: n(i.quantity) })) } : null;
}
