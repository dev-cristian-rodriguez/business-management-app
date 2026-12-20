"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { get } from "@/lib/client-api";
import type { ProductDTO, ProductPage } from "@/server/queries";

export type ProductFilter = "all" | "favorites" | "low";

function buildUrl(q: string, filter: ProductFilter, tracked: boolean, cursor?: string | null) {
  const sp = new URLSearchParams();
  if (q.trim()) sp.set("q", q.trim());
  if (filter === "favorites") sp.set("favorites", "1");
  if (filter === "low") sp.set("lowStock", "1");
  if (tracked) sp.set("tracked", "1");
  if (cursor) sp.set("cursor", cursor);
  return `/api/products?${sp}`;
}

/**
 * Server-side, paged product search (debounced, stale requests aborted). `initial` is the
 * server-rendered first page for the unfiltered list, so the page shows products without a
 * round-trip; without it the first page is fetched when `enabled` becomes true.
 */
export function useProductSearch({ initial, tracked = false, enabled = true }: { initial?: ProductPage; tracked?: boolean; enabled?: boolean } = {}) {
  const [q, setQ] = useState("");
  const [filter, setFilterState] = useState<ProductFilter>("all");
  const [items, setItems] = useState<ProductDTO[]>(initial?.items ?? []);
  const [nextCursor, setNextCursor] = useState<string | null>(initial?.nextCursor ?? null);
  const [loading, setLoading] = useState(!initial && enabled);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The server-rendered page already answers the default query.
  const usedInitial = useRef(!!initial);
  // Bumped on every query change so a late "load more" for an old query is ignored.
  const generation = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    if (usedInitial.current && !q && filter === "all") {
      usedInitial.current = false;
      return;
    }
    usedInitial.current = false;
    const gen = ++generation.current;
    const ctl = new AbortController();
    const timer = setTimeout(
      async () => {
        const { data, error } = await get<ProductPage>(buildUrl(q, filter, tracked), ctl.signal);
        if (ctl.signal.aborted || gen !== generation.current) return;
        setLoading(false);
        if (error) return setError(error);
        if (data) {
          setError(null);
          setItems(data.items);
          setNextCursor(data.nextCursor);
        }
      },
      q ? 250 : 0,
    );
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [q, filter, tracked, enabled]);

  const setQuery = useCallback((v: string) => {
    setQ(v);
    setLoading(true);
  }, []);
  const setFilter = useCallback((f: ProductFilter) => {
    setFilterState(f);
    setLoading(true);
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    const gen = generation.current;
    setLoadingMore(true);
    const { data, error } = await get<ProductPage>(buildUrl(q, filter, tracked, nextCursor));
    setLoadingMore(false);
    if (gen !== generation.current) return;
    if (error) return setError(error);
    if (data) {
      setItems((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        return [...prev, ...data.items.filter((p) => !seen.has(p.id))];
      });
      setNextCursor(data.nextCursor);
    }
  }, [nextCursor, loadingMore, q, filter, tracked]);

  return { q, setQuery, filter, setFilter, items, hasMore: !!nextCursor, loadMore, loading, loadingMore, error };
}

/** Exact code (barcode) lookup → the product, or null when no product has that code. */
export async function findBySku(code: string): Promise<{ product: ProductDTO | null; error?: string }> {
  const { data, error } = await get<ProductPage>(`/api/products?sku=${encodeURIComponent(code)}&limit=1`);
  return { product: data?.items[0] ?? null, error };
}
