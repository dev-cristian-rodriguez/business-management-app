"use client";

import type { PaymentMethod } from "@prisma/client";
import { useTranslations } from "next-intl";
import { PAYMENT_METHODS } from "@/lib/catalog";
import { cn } from "../ui/core";
import { MethodIcon } from "../ui/icons";

/** Payment method tiles. `compact`: smaller tiles for the desktop checkout panel. */
export function MethodGrid({ value, onChange, compact }: { value: PaymentMethod; onChange: (m: PaymentMethod) => void; compact?: boolean }) {
  const tc = useTranslations("catalog");
  return (
    <div className={cn("grid grid-cols-3", compact ? "gap-2" : "gap-2.5")}>
      {PAYMENT_METHODS.map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={value === m}
          onClick={() => onChange(m)}
          className={cn(
            "flex flex-col items-center justify-center rounded-2xl border-2 bg-card px-1 text-center font-semibold leading-tight transition",
            compact ? "h-[64px] gap-1 rounded-xl text-[12px]" : "h-[88px] gap-2 text-[13.5px]",
            value === m ? "border-income text-ink shadow-sm" : "border-line text-ink-soft hover:border-line-strong",
          )}
        >
          <MethodIcon method={m} size={compact ? 20 : 26} />
          {tc(`method.${m}`)}
        </button>
      ))}
    </div>
  );
}
