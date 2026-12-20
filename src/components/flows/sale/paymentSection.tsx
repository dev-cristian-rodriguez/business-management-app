"use client";

import type { PaymentMethod } from "@prisma/client";
import { useTranslations } from "next-intl";
import { useFmt } from "@/i18n/client";
import { PAYMENT_METHODS } from "@/lib/catalog";
import { MethodGrid } from "../../forms/methodGrid";
import { cn, inputClass } from "../../ui/core";
import { MoneyInput } from "../../ui/inputs";
import type { CheckoutApi } from "./useCheckout";

/** Number of payments (1–8) and their methods; with several, amounts must add up to the total. */
export function PaymentSection({ co, compact }: { co: CheckoutApi; compact?: boolean }) {
  const t = useTranslations("sales");
  const tc = useTranslations("catalog");
  const fmt = useFmt();
  const { split, splitSum, total } = co;
  return (
    <div>
      <p className={cn("mb-3 font-semibold", compact ? "text-sm" : "text-[16px]")}>
        {t("checkout.paymentsTitle")} <span className="text-expense">*</span>
      </p>
      <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => co.choosePayCount(n)}
            className={cn("flex shrink-0 items-center justify-center rounded-xl border font-semibold tnum transition", compact ? "h-9 w-9 text-sm" : "h-12 w-12 text-lg", co.payCount === n ? "border-brand bg-brand" : "border-line-strong bg-card hover:border-ink/40")}
          >
            {n}
          </button>
        ))}
      </div>
      {co.payCount === 1 ? (
        <MethodGrid value={co.method} onChange={co.setMethod} compact={compact} />
      ) : (
        <div className="space-y-2">
          {split.map((s, i) => (
            <div key={i} className="flex gap-2">
              <select
                aria-label={t("checkout.paymentMethodAria", { n: i + 1 })}
                className={cn(inputClass, "w-[46%] px-3")}
                value={s.method}
                onChange={(e) => co.setSplit((arr) => arr.map((x, j) => (j === i ? { ...x, method: e.target.value as PaymentMethod } : x)))}
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {tc(`methodShort.${m}`)}
                  </option>
                ))}
              </select>
              <MoneyInput className="flex-1" value={s.amount} onChange={(v) => co.setSplit((arr) => arr.map((x, j) => (j === i ? { ...x, amount: v } : x)))} />
            </div>
          ))}
          <p className={cn("text-right text-sm font-medium", splitSum === total ? "text-income" : "text-expense")}>
            {splitSum === total ? t("checkout.paymentsComplete") : splitSum < total ? t("checkout.paymentsMissing", { amount: fmt.cop(total - splitSum) }) : t("checkout.paymentsOver", { amount: fmt.cop(splitSum - total) })}
          </p>
        </div>
      )}
    </div>
  );
}
