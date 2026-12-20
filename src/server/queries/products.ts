import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { n, productSelect, toProduct, type ProductDTO } from "./shared";

export const PRODUCT_PAGE = 40;

export type ProductSearch = {
  q?: string;
  /** Page size (1–100). */
  limit?: number;
  /** Opaque cursor from a previous page (keyset: the last row's sort key). */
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
type Cursor = { f: boolean; n: string; i: string };
const encodeCursor = (c: Cursor) => Buffer.from(JSON.stringify(c)).toString("base64url");
/** Invalid or tampered cursors simply restart from the first page. */
function decodeCursor(raw: string | null | undefined): Cursor | null {
  if (!raw) return null;
  try {
    const c = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
    return typeof c?.f === "boolean" && typeof c?.n === "string" && typeof c?.i === "string" ? c : null;
  } catch {
    return null;
  }
}

export async function searchProducts(businessId: string, opts: ProductSearch = {}): Promise<ProductPage> {
  const take = Math.min(100, Math.max(1, Math.trunc(opts.limit ?? PRODUCT_PAGE)));
  if (opts.sku) {
    const rows = await prisma.product.findMany({ where: { businessId, sku: { equals: opts.sku, mode: "insensitive" } }, select: productSelect, orderBy: { name: "asc" }, take });
    return { items: rows.map(toProduct), nextCursor: null };
  }
  const after = decodeCursor(opts.cursor);
  const q = opts.q?.trim() ?? "";
  const where: Prisma.ProductWhereInput = {
    businessId,
    ...(opts.tracked ? { trackStock: true } : {}),
    ...(opts.favorites ? { favorite: true } : {}),
    ...(opts.lowStock ? { trackStock: true, stockQty: { lte: prisma.product.fields.lowStockThreshold } } : {}),
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { equals: q, mode: "insensitive" } }] } : {}),
  };
  // Keyset paging on (favorite DESC, name ASC, id ASC): every page costs the same, however deep.
  const afterWhere: Prisma.ProductWhereInput = after
    ? {
        OR: [
          ...(after.f ? [{ favorite: false }] : []),
          { favorite: after.f, name: { gt: after.n } },
          { favorite: after.f, name: after.n, id: { gt: after.i } },
        ],
      }
    : {};
  const [rows, exact] = await Promise.all([
    // One extra row tells whether there is a next page without a COUNT.
    prisma.product.findMany({ where: { AND: [where, afterWhere] }, select: productSelect, orderBy: [{ favorite: "desc" }, { name: "asc" }, { id: "asc" }], take: take + 1 }),
    q && !after ? prisma.product.findFirst({ where: { ...where, sku: { equals: q, mode: "insensitive" } }, select: productSelect }) : null,
  ]);
  const page = rows.slice(0, take);
  const items = exact ? [exact, ...page.filter((p) => p.id !== exact.id)] : page;
  const last = page.at(-1);
  return { items: items.map(toProduct), nextCursor: rows.length > take && last ? encodeCursor({ f: last.favorite, n: last.name, i: last.id }) : null };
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
