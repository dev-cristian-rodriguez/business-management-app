"use client";

import type { PaymentMethod } from "@prisma/client";
import { useTranslations } from "next-intl";
import { PAYMENT_METHODS } from "@/lib/catalog";
import { cn } from "../ui/core";
import { MethodIcon } from "../ui/icons";

export function MethodGrid({ value, onChange }: { value: PaymentMethod; onChange: (m: PaymentMethod) => void }) {
  const tc = useTranslations("catalog");
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {PAYMENT_METHODS.map((m) => (
        <button
          key={m}
          type="button"
          aria-pressed={value === m}
          onClick={() => onChange(m)}
          className={cn(
            "flex h-[88px] flex-col items-center justify-center gap-2 rounded-2xl border-2 bg-white px-1 text-center text-[13.5px] font-semibold leading-tight transition",
            value === m ? "border-income text-ink shadow-sm" : "border-line text-ink-soft hover:border-line-strong",
          )}
        >
          <MethodIcon method={m} size={26} />
          {tc(`method.${m}`)}
        </button>
      ))}
    </div>
  );
}
