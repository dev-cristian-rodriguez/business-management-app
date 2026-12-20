import "server-only";
import { prisma } from "@/lib/db";
import { productSelect, listInclude, toListTx, toProduct } from "./shared";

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
