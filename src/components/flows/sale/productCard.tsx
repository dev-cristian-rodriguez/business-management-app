"use client";

import { AlertCircle, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { useFmt } from "@/i18n/client";
import { UNIT_DECIMALS } from "@/lib/catalog";
import type { ProductDTO } from "@/server/queries";
import { ProductThumb } from "../../productThumb";
import { Badge, cn } from "../../ui/core";
import { Stepper } from "../../ui/inputs";
import { isLow } from "./types";

export function ProductCard({ p, qty, onQty }: { p: ProductDTO; qty: number; onQty: (n: number) => void }) {
  const t = useTranslations("sales");
  const ti = useTranslations("inventory");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const out = p.trackStock && p.stockQty <= 0;
  return (
    <li className={cn("flex gap-3 rounded-2xl border bg-card p-3 transition", qty > 0 ? "border-ink shadow-card" : "border-line-strong/70", out && "opacity-60")}>
      <ProductThumb imageId={p.imageId} icon={p.icon} name={p.name} size="lg" />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <p className="min-w-0 flex-1 truncate text-[16px] font-medium">{p.name}</p>
          {p.favorite ? <Star size={17} className="shrink-0 fill-brand text-brand-strong" aria-label={t("select.favorite")} /> : null}
          {isLow(p) ? <AlertCircle size={18} className="shrink-0 text-expense" /> : null}
        </div>
        <div className="mt-1">
          {p.trackStock ? (
            <Badge tone={out || isLow(p) ? "expense" : "income"}>
              {out ? ti("badge.soldOut") : UNIT_DECIMALS[p.unit] ? ti("qtyUnit", { qty: fmt.qty(p.stockQty), unit: tc(`unitShort.${p.unit}`) }) : ti("badge.available", { count: p.stockQty, qty: fmt.qty(p.stockQty) })}
            </Badge>
          ) : (
            <Badge tone="info">{ti("badge.service")}</Badge>
          )}
        </div>
        <div className="mt-2 flex items-end justify-between gap-2">
          <p className="text-[17px] font-bold tnum">
            {fmt.cop(p.salePrice)}
            {UNIT_DECIMALS[p.unit] ? <span className="text-xs font-medium text-muted"> /{tc(`unitShort.${p.unit}`)}</span> : null}
          </p>
          <Stepper size="sm" value={qty} onChange={onQty} max={p.trackStock ? p.stockQty : undefined} decimals={UNIT_DECIMALS[p.unit]} label={tCommon("quantity")} />
        </div>
      </div>
    </li>
  );
}
