import "server-only";
import { prisma } from "@/lib/db";

/** Stock valued at sale price (what the shelves would bring in), for the desktop KPI row. */
export async function getInventorySaleValue(businessId: string): Promise<number> {
  const r = await prisma.$queryRaw<{ total: number }[]>`SELECT COALESCE(ROUND(SUM("salePrice" * "stockQty")), 0)::int AS total FROM "Product" WHERE "businessId" = ${businessId} AND "trackStock" AND "stockQty" > 0`;
  return r[0]?.total ?? 0;
}
