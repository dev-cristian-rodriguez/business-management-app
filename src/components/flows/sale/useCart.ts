"use client";

import { useCallback, useEffect, useState } from "react";
import type { ProductDTO } from "@/server/queries";
import { lineTotal, type CartItem } from "./types";

/** Cart keyed by product id, with the product snapshot in each line. Warns before leaving with items. */
export function useCart(initial: CartItem[]) {
  const [cart, setCart] = useState<Record<string, CartItem>>(() => Object.fromEntries(initial.map((l) => [l.productId, l])));

  const hasCart = Object.keys(cart).length > 0;
  useEffect(() => {
    if (!hasCart) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasCart]);

  const setQty = useCallback(
    (p: ProductDTO, quantity: number) => setCart((c) => ({ ...c, [p.id]: { productId: p.id, product: c[p.id]?.product ?? p, unitPrice: c[p.id]?.unitPrice ?? p.salePrice, quantity } })),
    [],
  );
  const setPrice = useCallback((id: string, unitPrice: number) => setCart((c) => (c[id] ? { ...c, [id]: { ...c[id], unitPrice } } : c)), []);
  const remove = useCallback(
    (id: string) =>
      setCart((c) => {
        const n = { ...c };
        delete n[id];
        return n;
      }),
    [],
  );

  const items = Object.values(cart).filter((l) => l.quantity > 0);
  const subtotal = items.reduce((s, l) => s + lineTotal(l.quantity, l.unitPrice), 0);
  const qtyOf = (id: string) => cart[id]?.quantity ?? 0;
  return { items, count: items.length, subtotal, qtyOf, setQty, setPrice, remove };
}
export type CartApi = ReturnType<typeof useCart>;
