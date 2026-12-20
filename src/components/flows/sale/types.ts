import type { ProductDTO } from "@/server/queries";

export type Mode = "products" | "free" | "quote";
export type Step = "select" | "confirm" | "checkout";
/** What the API receives per line. */
export type CartLine = { productId: string; quantity: number; unitPrice: number };
/** A cart line keeps the product snapshot, so it renders even when the product is not in the current search results. */
export type CartItem = CartLine & { product: ProductDTO };

export const lineTotal = (q: number, p: number) => Math.round((Math.round(q * 1000) * p) / 1000);
export const isLow = (p: ProductDTO) => p.trackStock && p.stockQty <= p.lowStockThreshold;
