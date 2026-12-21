"use client";

import { PackagePlus, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFmt } from "@/i18n/client";
import { UNIT_DECIMALS } from "@/lib/catalog";
import type { ProductDTO } from "@/server/queries";
import { ProductThumb } from "../../productThumb";
import { Button } from "../../ui/core";
import { Stepper } from "../../ui/inputs";
import { ProductPickerSheet } from "../productPickerSheet";

export type RestockLine = { product: ProductDTO; quantity: number };

/** "Purchase" expenses: which stock-tracked products came in, and an estimated cost from their cost price. */
export function RestockSection({ lines, onChange, onUseEstimate }: { lines: RestockLine[]; onChange: (lines: RestockLine[]) => void; onUseEstimate: (amount: number) => void }) {
  const t = useTranslations("expenses");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const [picking, setPicking] = useState(false);
  const estimated = lines.reduce((s, r) => s + Math.round(r.product.costPrice * r.quantity), 0);

  function pick(p: ProductDTO) {
    setPicking(false);
    const i = lines.findIndex((l) => l.product.id === p.id);
    onChange(i >= 0 ? lines.map((l, j) => (j === i ? { ...l, quantity: l.quantity + 1 } : l)) : [...lines, { product: p, quantity: 1 }]);
  }

  return (
    <div className="rounded-2xl border border-line bg-card p-4">
      <p className="flex items-center gap-2 text-[15px] font-semibold">
        <PackagePlus size={19} /> {t("flow.restockTitle")}
      </p>
      <p className="mt-0.5 text-sm text-muted">{t("flow.restockHint")}</p>
      <div className="mt-3 space-y-3">
        {lines.map((r, i) => (
          <div key={r.product.id} className="flex flex-wrap items-center gap-2">
            <ProductThumb imageId={r.product.imageId} icon={r.product.icon} name={r.product.name} size="sm" />
            <p className="min-w-0 flex-1 truncate text-[15px] font-medium">{r.product.name}</p>
            <Stepper size="sm" value={r.quantity} min={0} decimals={UNIT_DECIMALS[r.product.unit]} label={tCommon("quantity")} onChange={(n) => onChange(lines.map((x, j) => (j === i ? { ...x, quantity: n } : x)))} />
            <button type="button" onClick={() => onChange(lines.filter((_, j) => j !== i))} className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-surface" aria-label={tCommon("remove")}>
              <Trash2 size={18} />
            </button>
          </div>
        ))}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button variant="soft" size="sm" onClick={() => setPicking(true)}>
            <Plus size={16} /> {t("flow.addProduct")}
          </Button>
          {estimated > 0 ? (
            <button type="button" onClick={() => onUseEstimate(estimated)} className="text-sm text-muted">
              {t.rich("flow.estimatedCost", {
                amount: fmt.cop(estimated),
                b: (c) => <span className="font-semibold text-ink tnum">{c}</span>,
                u: (c) => <span className="font-semibold text-ink underline">{c}</span>,
              })}
            </button>
          ) : null}
        </div>
      </div>
      <ProductPickerSheet open={picking} onClose={() => setPicking(false)} onPick={pick} title={t("flow.product")} tracked />
    </div>
  );
}
