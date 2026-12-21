"use client";

import { AlertCircle, ScanLine, Search, ShoppingCart, Star, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useFmt } from "@/i18n/client";
import { UNIT_DECIMALS } from "@/lib/catalog";
import type { PartyBrief, ProductDTO, ProductPage } from "@/server/queries";
import { BarcodeScanButton } from "../../barcodeScanner";
import { ProductThumb } from "../../productThumb";
import { useApp } from "../../shell/appProvider";
import { cn, inputClass, SummaryButton } from "../../ui/core";
import { EmptyState } from "../../ui/emptyState";
import { Chips, MoneyInput, Stepper } from "../../ui/inputs";
import { LoadMore } from "../loadMore";
import { CheckoutError, CheckoutPrimary, CheckoutSecondary } from "./checkoutFields";
import { SaleHeader } from "./flowHeader";
import { isLow, lineTotal, type Mode } from "./types";
import type { CartApi } from "./useCart";
import type { CheckoutApi } from "./useCheckout";
import { findBySku, useProductSearch } from "./useProductSearch";

/** Average gap between keystrokes below which a burst that ends in Enter is a barcode scanner. */
const SCANNER_MS = 35;
const isTyping = (el: Element | null) => !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el as HTMLElement).isContentEditable);

/**
 * Desktop point of sale: product grid on the left, the cart and the whole checkout in a sticky
 * panel on the right (no steps). Keyboard: "/" focuses the search, ↑ ↓ ← → move the highlight,
 * Enter adds the highlighted product, and a barcode scanner typing into the search adds by code.
 */
export function PosView({ mode, initialPage, cart, co, initialClient, backHref }: { mode: Mode; initialPage: ProductPage; cart: CartApi; co: CheckoutApi; initialClient?: PartyBrief | null; backHref: string }) {
  const t = useTranslations("sales");
  const ti = useTranslations("inventory");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const { toast } = useApp();
  const search = useProductSearch({ initial: initialPage });
  const [activeRaw, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const grid = useRef<HTMLUListElement>(null);
  const keyTimes = useRef<number[]>([]);
  const quote = mode === "quote";
  const items = search.items;
  const active = Math.min(activeRaw, Math.max(0, items.length - 1));
  const catalogEmpty = initialPage.items.length === 0;

  /** +1 (or +step) of a product; sales can't go over the stock, quotes can. */
  function add(p: ProductDTO, step = 1) {
    const next = Math.round((cart.qtyOf(p.id) + step) * 1000) / 1000;
    if (!quote && p.trackStock && next > p.stockQty) {
      toast(t("scan.noStock", { name: p.name }), "error");
      return false;
    }
    cart.setQty(p, next);
    return true;
  }
  async function addByCode(code: string) {
    const { product, error } = await findBySku(code);
    if (error) return toast(error, "error");
    if (!product) return toast(t("scan.notFound", { code }), "error");
    if (add(product)) toast(t("scan.added", { name: product.name }));
  }

  // "/" focuses the product search from anywhere on the page (unless typing or in a dialog).
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || isTyping(document.activeElement) || document.querySelector("[role=dialog]")) return;
      e.preventDefault();
      input.current?.focus();
      input.current?.select();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  /** Tiles per row, read from the layout (the grid is responsive). */
  function columns() {
    const tiles = grid.current?.querySelectorAll<HTMLElement>("[data-index]");
    if (!tiles?.length) return 1;
    const top = tiles[0].offsetTop;
    let n = 0;
    for (const el of tiles) {
      if (el.offsetTop !== top) break;
      n++;
    }
    return Math.max(1, n);
  }
  function move(delta: number) {
    if (!items.length) return;
    const next = Math.max(0, Math.min(items.length - 1, active + delta));
    setActive(next);
    // Keep the highlighted tile in view (below the sticky top bar).
    grid.current?.querySelector(`[data-index="${next}"]`)?.scrollIntoView({ block: "nearest" });
  }

  function onSearchKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
      keyTimes.current = [...keyTimes.current, e.timeStamp].slice(-40);
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      move(e.key === "ArrowDown" ? columns() : -columns());
    } else if (e.key === "Escape" && search.q) {
      e.preventDefault();
      search.setQuery("");
      setActive(0);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const code = search.q.trim();
      const times = keyTimes.current;
      keyTimes.current = [];
      const burst = code.length >= 4 && times.length >= code.length ? (times[times.length - 1] - times[times.length - code.length]) / (code.length - 1) : Infinity;
      if (burst < SCANNER_MS) {
        search.setQuery("");
        setActive(0);
        void addByCode(code);
        return;
      }
      const p = items[active];
      if (p && !search.loading) add(p);
    }
  }
  function onTileKey(e: KeyboardEvent<HTMLButtonElement>, i: number) {
    const delta = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : e.key === "ArrowDown" ? columns() : e.key === "ArrowUp" ? -columns() : 0;
    if (!delta) return;
    e.preventDefault();
    const next = Math.max(0, Math.min(items.length - 1, i + delta));
    setActive(next);
    grid.current?.querySelector<HTMLButtonElement>(`[data-index="${next}"] button`)?.focus();
  }

  return (
    // Fills the screen under the top bar: the catalog scrolls on its own, the panel keeps its place.
    <div className="flex h-[calc(100dvh-4rem)] min-h-[560px] flex-col pb-6">
      <SaleHeader backHref={backHref} title={quote ? t("checkout.newQuote") : t("checkout.newSale")} />
      <div className="mt-2 grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_380px] gap-6 xl:grid-cols-[minmax(0,1fr)_420px] 2xl:gap-8">
        {/* Catalog */}
        <section className="flex min-h-0 min-w-0 flex-col" aria-label={t("select.title")}>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
              <input
                ref={input}
                type="search"
                autoFocus
                className={cn(inputClass, "pl-11 pr-24 shadow-card")}
                placeholder={t("select.searchPlaceholder")}
                value={search.q}
                onChange={(e) => {
                  search.setQuery(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onSearchKey}
              />
              <span className="pointer-events-none absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1.5 text-xs text-subtle">
                <ScanLine size={14} />
                <kbd className="rounded-md border border-line bg-surface px-1.5 py-px font-semibold text-muted">/</kbd>
              </span>
            </div>
            <BarcodeScanButton onDetected={(code) => void addByCode(code)} />
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <Chips
              value={search.filter}
              onChange={(f) => {
                search.setFilter(f);
                setActive(0);
              }}
              options={[
                { value: "all", label: ti("list.filterAll") },
                { value: "favorites", label: t("select.filterFavorites"), icon: <Star size={16} /> },
                { value: "low", label: ti("list.filterLow"), icon: <AlertCircle size={16} /> },
              ]}
            />
            <p className="hidden shrink-0 text-xs text-subtle lg:block">{t("pos.keyboardHint")}</p>
          </div>

          {catalogEmpty ? (
            <div className="mt-4 rounded-2xl border border-line bg-card shadow-card">
              <EmptyState title={t("select.noProductsTitle")} message={t("select.noProductsBody")} action={<Link href="/inventory/new" className="font-semibold underline">{ti("list.createProduct")}</Link>} />
            </div>
          ) : (
            <ul ref={grid} className={cn("thin-scrollbar -mx-1 mt-4 grid min-h-0 flex-1 auto-rows-max grid-cols-2 gap-3 overflow-y-auto px-1 pb-1 pt-1 lg:grid-cols-3 2xl:grid-cols-4", search.loading && "opacity-60")} aria-busy={search.loading}>
              {items.map((p, i) => {
                const qty = cart.qtyOf(p.id);
                const out = p.trackStock && p.stockQty <= 0;
                const decimals = UNIT_DECIMALS[p.unit];
                return (
                  <li key={p.id} data-index={i} className="scroll-my-1">
                    <button
                      type="button"
                      onClick={() => (setActive(i), add(p))}
                      onKeyDown={(e) => onTileKey(e, i)}
                      aria-label={t("pos.addItem", { name: p.name })}
                      className={cn(
                        "group relative flex h-full w-full flex-col rounded-2xl border bg-card p-3 text-left shadow-card transition hover:-translate-y-px hover:border-line-strong hover:shadow-elevated focus:outline-none focus-visible:ring-4 focus-visible:ring-brand/40",
                        qty > 0 ? "border-ink/70" : "border-line",
                        i === active && "ring-2 ring-brand",
                        out && !quote && "opacity-55",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <ProductThumb imageId={p.imageId} icon={p.icon} name={p.name} />
                        <div className="flex flex-col items-end gap-1">
                          {qty > 0 ? (
                            <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-inverse px-2 text-xs font-bold text-white tnum" aria-label={t("pos.inCart", { qty: fmt.qty(qty) })}>
                              {fmt.qty(qty)}
                            </span>
                          ) : null}
                          {p.favorite ? <Star size={15} className="fill-brand text-brand-strong" aria-label={t("select.favorite")} /> : null}
                        </div>
                      </div>
                      <p className="mt-3 line-clamp-2 min-h-[2.5rem] text-[14.5px] font-semibold leading-5">{p.name}</p>
                      <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                        <p className="text-[16px] font-bold tnum">
                          {fmt.cop(p.salePrice)}
                          {decimals ? <span className="text-xs font-medium text-muted"> /{tc(`unitShort.${p.unit}`)}</span> : null}
                        </p>
                        {p.trackStock ? (
                          <span className={cn("text-xs font-medium tnum", out || isLow(p) ? "text-expense" : "text-muted")}>
                            {out ? ti("badge.soldOut") : decimals ? ti("qtyUnit", { qty: fmt.qty(p.stockQty), unit: tc(`unitShort.${p.unit}`) }) : ti("badge.available", { count: p.stockQty, qty: fmt.qty(p.stockQty) })}
                          </span>
                        ) : (
                          <span className="text-xs font-medium text-info">{ti("badge.service")}</span>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
              {items.length === 0 && !search.loading ? <li className="col-span-full rounded-2xl border border-dashed border-line-strong py-12 text-center text-sm text-muted">{search.error ?? tCommon("noResults")}</li> : null}
              {items.length === 0 && search.loading ? <li className="col-span-full py-12 text-center text-sm text-muted">{tCommon("loading")}</li> : null}
              <LoadMore hasMore={search.hasMore} loading={search.loadingMore} onMore={search.loadMore} label={t("select.seeMore")} />
            </ul>
          )}
        </section>

        {/* Cart + checkout */}
        <aside className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-line bg-card shadow-elevated" aria-label={quote ? t("pos.quoteTitle") : t("pos.cartTitle")}>
          <div className="flex items-center gap-2 border-b border-line px-5 py-4">
            <ShoppingCart size={18} className="text-muted" />
            <h2 className="flex-1 text-[15px] font-bold">{quote ? t("pos.quoteTitle") : t("pos.cartTitle")}</h2>
            {cart.count ? (
              <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-semibold text-muted tnum">{t("pos.itemCount", { count: cart.count })}</span>
            ) : null}
          </div>

          <div className="thin-scrollbar flex-1 overflow-y-auto">
            {cart.count === 0 ? (
              <div className="flex flex-col items-center px-6 py-8 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-surface text-subtle">
                  <ShoppingCart size={22} />
                </span>
                <p className="mt-3 text-sm font-semibold">{t("pos.emptyTitle")}</p>
                <p className="mt-1 max-w-[240px] text-xs text-muted">{t("pos.emptyBody")}</p>
              </div>
            ) : (
              <ul className="divide-y divide-line px-5">
                {cart.items.map((l) => {
                  const p = l.product;
                  const decimals = UNIT_DECIMALS[p.unit];
                  return (
                    <li key={l.productId} className="py-3.5">
                      <div className="flex items-start gap-3">
                        <ProductThumb imageId={p.imageId} icon={p.icon} name={p.name} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{p.name}</p>
                          <p className="text-xs text-muted tnum">
                            {fmt.qty(l.quantity)} × {fmt.cop(l.unitPrice)}
                          </p>
                        </div>
                        <p className="text-sm font-bold tnum">{fmt.cop(lineTotal(l.quantity, l.unitPrice))}</p>
                        <button type="button" onClick={() => cart.remove(l.productId)} className="-mr-1.5 -mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-subtle transition hover:bg-expense-soft hover:text-expense" aria-label={t("confirm.removeItem", { name: p.name })}>
                          <X size={15} />
                        </button>
                      </div>
                      <div className="mt-2.5 flex items-center gap-2 pl-[52px]">
                        <Stepper size="sm" value={l.quantity} onChange={(n) => cart.setQty(p, n)} min={0} max={!quote && p.trackStock ? p.stockQty : undefined} decimals={decimals} label={tCommon("quantity")} />
                        <MoneyInput className="min-w-0 flex-1 [&_input]:h-11 [&_input]:text-sm" value={l.unitPrice} onChange={(v) => cart.setPrice(p.id, v ?? 0)} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {cart.count ? (
              <div className="flex justify-end px-5">
                <button type="button" onClick={() => cart.items.forEach((l) => cart.remove(l.productId))} className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-muted transition hover:bg-expense-soft hover:text-expense">
                  <Trash2 size={13} /> {t("pos.clear")}
                </button>
              </div>
            ) : null}

            <div className="mt-3 flex flex-col gap-4 border-t border-line bg-surface/40 px-5 py-5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-subtle">{quote ? t("pos.quoteDetails") : t("pos.payment")}</p>
              <CheckoutPrimary mode={mode} co={co} compact />
              <CheckoutSecondary mode={mode} co={co} compact initialClient={initialClient} totals={false} />
            </div>
          </div>

          <div className="space-y-3 border-t border-line px-5 py-4">
            <dl className="space-y-1 text-sm">
              {co.disc > 0 ? (
                <>
                  <div className="flex justify-between text-muted">
                    <dt>{tCommon("subtotal")}</dt>
                    <dd className="tnum">{fmt.cop(co.subtotal)}</dd>
                  </div>
                  <div className="flex justify-between text-muted">
                    <dt>{tCommon("discount")}</dt>
                    <dd className="tnum">-{fmt.cop(co.disc)}</dd>
                  </div>
                </>
              ) : null}
              <div className="flex items-baseline justify-between">
                <dt className="font-semibold">{tCommon("total")}</dt>
                <dd className="text-2xl font-bold tracking-tight tnum">{fmt.cop(co.total)}</dd>
              </div>
            </dl>
            <CheckoutError co={co} />
            <SummaryButton count={cart.count} label={quote ? t("checkout.createQuote") : t("checkout.createSale")} amount={fmt.cop(co.total)} disabled={cart.count === 0 || co.total <= 0} busy={co.busy} onClick={co.submit} />
          </div>
        </aside>
      </div>
    </div>
  );
}

/** Placeholder for the one frame before the viewport is known (desktop only). */
export function PosSkeleton() {
  return (
    <div className="hidden grid-cols-[minmax(0,1fr)_380px] gap-6 pt-16 md:grid xl:grid-cols-[minmax(0,1fr)_420px]" aria-hidden>
      <div className="space-y-4">
        <div className="h-12 animate-shimmer rounded-xl bg-line/70" />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="h-44 animate-shimmer rounded-2xl bg-line/60" />
          ))}
        </div>
      </div>
      <div className="h-[520px] animate-shimmer rounded-2xl bg-line/60" />
    </div>
  );
}
