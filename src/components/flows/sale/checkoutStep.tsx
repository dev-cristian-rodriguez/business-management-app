"use client";

import { useTranslations } from "next-intl";
import { useFmt } from "@/i18n/client";
import type { PartyBrief } from "@/server/queries";
import { StickyFooter, SummaryButton } from "../../ui/core";
import { CheckoutError, CheckoutPrimary, CheckoutSecondary } from "./checkoutFields";
import { SaleHeader } from "./flowHeader";
import type { Mode } from "./types";
import type { CheckoutApi } from "./useCheckout";

/**
 * Step 3: paid/credit, date, payments, discount, client and extras; then submit.
 * Mobile: one column. Desktop: a two-column card (how it's paid | who and extras + submit).
 */
export function CheckoutStep({ mode, co, count, initialClient, onBack }: { mode: Mode; co: CheckoutApi; count: number; initialClient?: PartyBrief | null; onBack?: () => void }) {
  const t = useTranslations("sales");
  const fmt = useFmt();
  const { quote, total } = co;

  return (
    // The products flow page is full width on desktop (for the POS); this form stays readable.
    <div className="flex min-h-dvh flex-col md:mx-auto md:min-h-0 md:w-full md:max-w-[1040px]">
      <SaleHeader title={quote ? t("checkout.newQuote") : t("checkout.newSale")} onBack={onBack} backHref="/balance" />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 md:mt-2 md:grid md:flex-none md:grid-cols-2 md:grid-rows-[auto_1fr] md:items-start md:[&>*:last-child]:mt-0 md:gap-x-10 md:gap-y-6 md:rounded-3xl md:border md:border-line md:bg-card md:p-8 md:shadow-card">
        <div className="flex flex-col gap-6 md:row-span-2">
          <CheckoutPrimary mode={mode} co={co} />
        </div>
        <div className="flex flex-col gap-6">
          <CheckoutSecondary mode={mode} co={co} initialClient={initialClient} />
          <CheckoutError co={co} />
        </div>
        <StickyFooter>
          <SummaryButton count={mode === "free" ? undefined : count} label={quote ? t("checkout.createQuote") : t("checkout.createSale")} amount={fmt.cop(total)} disabled={total <= 0} busy={co.busy} onClick={co.submit} />
        </StickyFooter>
      </div>
    </div>
  );
}
