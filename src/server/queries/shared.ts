import "server-only";
import { Prisma, type PaymentMethod } from "@prisma/client";
import { prisma } from "@/lib/db";
import { dayEnd, dayStart } from "@/lib/dates";

export const n = (d: Prisma.Decimal | number | null | undefined) => (d == null ? 0 : typeof d === "number" ? d : d.toNumber());

/** Credit transactions live in Deudas until paid; Balance counts PAID only. */
export const countsInBalance = (t: { status: string }) => t.status === "PAID";

// ───────────── Products ─────────────
export const productSelect = {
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
  icon: true,
  favorite: true,
  taxRate: true,
  updatedAt: true,
} satisfies Prisma.ProductSelect;
export type RawProduct = Prisma.ProductGetPayload<{ select: typeof productSelect }>;
export function toProduct(p: RawProduct) {
  return { ...p, stockQty: n(p.stockQty), lowStockThreshold: n(p.lowStockThreshold), updatedAt: p.updatedAt.toISOString() };
}
export type ProductDTO = ReturnType<typeof toProduct>;
export const isLow = (p: { trackStock: boolean; stockQty: number; lowStockThreshold: number }) => p.trackStock && p.stockQty <= p.lowStockThreshold;


export type PartyBrief = { id: string; name: string; phone: string | null };
export const partySelect = { id: true, name: true, phone: true } as const;


// ───────────── Transactions ─────────────
export const listInclude = {
  client: { select: { id: true, name: true } },
  supplier: { select: { id: true, name: true } },
  category: { select: { id: true, name: true, icon: true } },
  payments: { select: { method: true, amount: true } },
  debt: { select: { status: true, balance: true } },
} satisfies Prisma.TransactionInclude;
export type RawListTx = Prisma.TransactionGetPayload<{ include: typeof listInclude }>;
export function toListTx(t: RawListTx) {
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

export async function txInRange(businessId: string, from: string, to: string, extra: Prisma.TransactionWhereInput = {}, take?: number) {
  const rows = await prisma.transaction.findMany({
    where: { businessId, occurredAt: { gte: dayStart(from), lt: dayEnd(to) }, ...extra },
    include: listInclude,
    orderBy: [{ occurredAt: "desc" }, { number: "desc" }],
    take,
  });
  return rows.map(toListTx);
}
