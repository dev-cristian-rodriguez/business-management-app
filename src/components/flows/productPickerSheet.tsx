"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFmt } from "@/i18n/client";
import { UNIT_DECIMALS } from "@/lib/catalog";
import type { ProductDTO } from "@/server/queries";
import { BarcodeScanButton } from "../barcodeScanner";
import { ProductThumb } from "../productThumb";
import { useApp } from "../shell/appProvider";
import { cn, inputClass } from "../ui/core";
import { Sheet } from "../ui/sheet";
import { LoadMore } from "./loadMore";
import { findBySku, useProductSearch } from "./sale/useProductSearch";

/** Sheet to pick one product with server-side search (and barcode lookup). `tracked` limits it to stock-tracked products. */
export function ProductPickerSheet({ open, onClose, onPick, title, tracked }: { open: boolean; onClose: () => void; onPick: (p: ProductDTO) => void; title: string; tracked?: boolean }) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      {open ? <PickerBody onPick={onPick} tracked={tracked} /> : null}
    </Sheet>
  );
}

function PickerBody({ onPick, tracked }: { onPick: (p: ProductDTO) => void; tracked?: boolean }) {
  const t = useTranslations("sales");
  const ti = useTranslations("inventory");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const { toast } = useApp();
  const search = useProductSearch({ tracked });

  async function onScan(code: string) {
    const { product, error } = await findBySku(code);
    if (error) return toast(error, "error");
    if (!product || (tracked && !product.trackStock)) return toast(t("scan.notFound", { code }), "error");
    onPick(product);
  }

  return (
    <div>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
          <input type="search" autoFocus className={cn(inputClass, "pl-11")} placeholder={t("select.searchPlaceholder")} value={search.q} onChange={(e) => search.setQuery(e.target.value)} />
        </div>
        <BarcodeScanButton onDetected={onScan} />
      </div>
      <ul className="mt-3 max-h-[50dvh] overflow-y-auto">
        {search.items.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onPick(p)} className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left hover:bg-surface">
              <ProductThumb imageId={p.imageId} icon={p.icon} name={p.name} size="sm" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{p.name}</span>
                <span className="block text-xs text-muted">
                  {p.trackStock ? (UNIT_DECIMALS[p.unit] ? ti("qtyUnit", { qty: fmt.qty(p.stockQty), unit: tc(`unitShort.${p.unit}`) }) : ti("badge.available", { count: p.stockQty, qty: fmt.qty(p.stockQty) })) : ti("badge.service")}
                </span>
              </span>
            </button>
          </li>
        ))}
        {search.items.length === 0 ? <li className="p-4 text-center text-sm text-muted">{search.loading ? tCommon("loading") : (search.error ?? tCommon("noResults"))}</li> : null}
        <LoadMore hasMore={search.hasMore} loading={search.loadingMore} onMore={search.loadMore} label={t("select.seeMore")} />
      </ul>
    </div>
  );
}
