"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFmt } from "@/i18n/client";
import { UNIT_DECIMALS } from "@/lib/catalog";
import { ProductThumb } from "../../productThumb";
import { Field, InfoBanner, StickyFooter, SummaryButton } from "../../ui/core";
import { EmptyState } from "../../ui/emptyState";
import { MoneyInput, Stepper } from "../../ui/inputs";
import { SaleHeader } from "./flowHeader";
import { lineTotal, type Mode } from "./types";
import type { CartApi } from "./useCart";

/** Step 2: confirm quantities and unit prices of the cart lines. */
export function CartStep({ mode, cart, onBack, onNext }: { mode: Mode; cart: CartApi; onBack: () => void; onNext: () => void }) {
  const t = useTranslations("sales");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  return (
    <div className="flex min-h-dvh flex-col md:min-h-0">
      <SaleHeader title={t("confirm.title")} onBack={onBack} />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <InfoBanner>{mode === "quote" ? t("confirm.quoteNoStock") : t("confirm.saleDeductsStock")}</InfoBanner>
        <ul className="mt-2 divide-y divide-line">
          {cart.items.map((l) => {
            const p = l.product;
            const decimals = UNIT_DECIMALS[p.unit];
            const qtyText = fmt.qty(l.quantity);
            return (
              <li key={l.productId} className="py-5">
                <div className="flex items-center gap-3">
                  <ProductThumb imageId={p.imageId} icon={p.icon} name={p.name} size="sm" />
                  <p className="min-w-0 flex-1 truncate text-[16px]">{p.name}</p>
                  <button type="button" onClick={() => cart.remove(l.productId)} className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-expense/70 text-expense hover:bg-expense-soft" aria-label={t("confirm.removeItem", { name: p.name })}>
                    <Trash2 size={18} />
                  </button>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <Field label={tCommon("quantity")} required>
                    <Stepper value={l.quantity} onChange={(n) => cart.setQty(p, n)} min={0} max={mode !== "quote" && p.trackStock ? p.stockQty : undefined} decimals={decimals} label={tCommon("quantity")} />
                  </Field>
                  <Field label={t("confirm.unitPrice")} required>
                    <MoneyInput value={l.unitPrice} onChange={(v) => cart.setPrice(p.id, v ?? 0)} />
                  </Field>
                </div>
                <p className="mt-3 text-[15px] text-ink-soft">
                  {decimals ? t("confirm.priceForMeasure", { qty: qtyText, unit: tc(`unitShort.${p.unit}`) }) : t("confirm.priceForUnits", { count: l.quantity, qty: qtyText })} <span className="font-semibold tnum">{fmt.cop(lineTotal(l.quantity, l.unitPrice))}</span>
                </p>
              </li>
            );
          })}
        </ul>
        {cart.count === 0 ? <EmptyState compact title={t("confirm.emptyTitle")} message={t("confirm.emptyBody")} /> : null}
        <StickyFooter>
          <SummaryButton count={cart.count} label={tCommon("confirm")} amount={fmt.cop(cart.subtotal)} disabled={cart.count === 0 || cart.subtotal <= 0} onClick={onNext} />
        </StickyFooter>
      </div>
    </div>
  );
}
