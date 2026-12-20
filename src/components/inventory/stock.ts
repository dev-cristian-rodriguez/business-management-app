import type { ProductDTO } from "@/server/queries";

/** Pure stock helpers, usable from server and client components. */
export type StockStatus = "ok" | "low" | "out" | "service";

export function stockStatus(p: Pick<ProductDTO, "trackStock" | "stockQty" | "lowStockThreshold">): StockStatus {
  if (!p.trackStock) return "service";
  if (p.stockQty <= 0) return "out";
  return p.stockQty <= p.lowStockThreshold ? "low" : "ok";
}

/** Margin over the sale price, in %; null when there's no price to compare against. */
export function marginPct(p: Pick<ProductDTO, "salePrice" | "costPrice">): number | null {
  return p.salePrice > 0 ? Math.round(((p.salePrice - p.costPrice) / p.salePrice) * 100) : null;
}
