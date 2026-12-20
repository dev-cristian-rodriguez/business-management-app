"use client";

import { AlertCircle, Search, Star } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useFmt } from "@/i18n/client";
import type { ProductDTO, ProductPage } from "@/server/queries";
import { BarcodeScanButton } from "../../barcode-scanner";
import { useApp } from "../../shell/app-provider";
import { cn, inputClass, StickyFooter, SummaryButton } from "../../ui/core";
import { EmptyState } from "../../ui/empty-state";
import { Chips } from "../../ui/inputs";
import { LoadMore } from "../load-more";
import { SaleHeader } from "./flow-header";
import { ProductCard } from "./product-card";
import type { CartApi } from "./use-cart";
import { findBySku, useProductSearch } from "./use-product-search";

/** Step 1: search the catalog on the server (favorites first), scan barcodes, fill the cart. */
export function ProductStep({ initialPage, cart, backHref, onNext }: { initialPage: ProductPage; cart: CartApi; backHref: string; onNext: () => void }) {
  const t = useTranslations("sales");
  const ti = useTranslations("inventory");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const { toast } = useApp();
  const search = useProductSearch({ initial: initialPage });
  const catalogEmpty = initialPage.items.length === 0;

  /** +1 of a scanned product (capped by stock), with a toast either way. */
  async function onScan(code: string) {
    const { product, error } = await findBySku(code);
    if (error) return toast(error, "error");
    if (!product) return toast(t("scan.notFound", { code }), "error");
    const next = cart.qtyOf(product.id) + 1;
    if (product.trackStock && next > product.stockQty) return toast(t("scan.noStock", { name: product.name }), "error");
    cart.setQty(product, next);
    toast(t("scan.added", { name: product.name }));
  }

  const qtyFor = (p: ProductDTO) => cart.qtyOf(p.id);

  return (
    <div className="flex min-h-dvh flex-col md:min-h-0">
      <SaleHeader backHref={backHref} title={t("select.title")} />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
            <input type="search" className={cn(inputClass, "pl-11")} placeholder={t("select.searchPlaceholder")} value={search.q} onChange={(e) => search.setQuery(e.target.value)} />
          </div>
          <BarcodeScanButton onDetected={onScan} />
        </div>
        <div className="mt-3">
          <Chips
            value={search.filter}
            onChange={search.setFilter}
            options={[
              { value: "all", label: ti("list.filterAll") },
              { value: "favorites", label: t("select.filterFavorites"), icon: <Star size={16} /> },
              { value: "low", label: ti("list.filterLow"), icon: <AlertCircle size={16} /> },
            ]}
          />
        </div>
        {catalogEmpty ? (
          <EmptyState title={t("select.noProductsTitle")} message={t("select.noProductsBody")} action={<Link href="/inventario/nuevo" className="font-semibold underline">{ti("list.createProduct")}</Link>} />
        ) : (
          <ul className={cn("mt-4 grid gap-3 pb-4 md:grid-cols-2", search.loading && "opacity-60")} aria-busy={search.loading}>
            {search.items.map((p) => (
              <ProductCard key={p.id} p={p} qty={qtyFor(p)} onQty={(n) => cart.setQty(p, n)} />
            ))}
            {search.items.length === 0 && !search.loading ? <li className="col-span-full py-10 text-center text-sm text-muted">{search.error ?? tCommon("noResults")}</li> : null}
            {search.items.length === 0 && search.loading ? <li className="col-span-full py-10 text-center text-sm text-muted">{tCommon("loading")}</li> : null}
            <LoadMore hasMore={search.hasMore} loading={search.loadingMore} onMore={search.loadMore} label={t("select.seeMore")} />
          </ul>
        )}
        <StickyFooter>
          <SummaryButton count={cart.count} label={t("select.addProducts")} amount={fmt.cop(cart.subtotal)} disabled={cart.count === 0} onClick={onNext} />
        </StickyFooter>
      </div>
    </div>
  );
}
