"use client";

import { AlertCircle, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFmt } from "@/i18n/client";
import type { PartyBrief } from "@/server/queries";
import { PartyPicker } from "../../forms/partyPicker";
import { cn, ErrorText, Field, InfoBanner, inputClass } from "../../ui/core";
import { MoneyInput, PillToggle } from "../../ui/inputs";
import { CreditInfo } from "./creditInfo";
import { PaymentSection } from "./paymentSection";
import type { Mode } from "./types";
import type { CheckoutApi } from "./useCheckout";

type Props = { mode: Mode; co: CheckoutApi; compact?: boolean };

/** Paid/debt, sale date, free-sale amount and payments: the "how it's paid" half of the checkout. */
export function CheckoutPrimary({ mode, co, compact }: Props) {
  const t = useTranslations("sales");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const [editDate, setEditDate] = useState(false);
  const { quote, today, date, status, total } = co;
  const credit = status === "CREDIT" && !quote;
  return (
    <>
      {!quote ? (
        <PillToggle
          value={status}
          onChange={co.setStatus}
          options={[
            { value: "PAID", label: t("checkout.paid") },
            { value: "CREDIT", label: t("checkout.debt"), tone: "expense" },
          ]}
        />
      ) : null}
      {credit ? <InfoBanner>{t("checkout.debtBanner")}</InfoBanner> : null}

      {!quote ? (
        <div className="flex items-center justify-between gap-3">
          {editDate ? (
            <input type="date" className={inputClass} value={date} max={today} onChange={(e) => co.setDate(e.target.value)} autoFocus onBlur={() => setEditDate(false)} />
          ) : (
            <>
              <p className={compact ? "text-sm" : "text-[16px]"}>
                <span className="font-semibold">{t("checkout.saleDate")}</span> {date === today ? t("checkout.todayDate", { date: fmt.dayMonthLong(date) }) : fmt.dayMonthLong(date)}
              </p>
              <button type="button" onClick={() => setEditDate(true)} className={cn("font-medium underline underline-offset-2", compact ? "text-sm" : "text-[15px]")}>
                {tCommon("edit")}
              </button>
            </>
          )}
        </div>
      ) : null}

      {mode === "free" ? (
        <div className="overflow-hidden rounded-2xl border border-line bg-card">
          <label className="block px-4 pt-3">
            <span className="text-[15px] font-medium">
              {t("checkout.value")} <span className="text-expense">*</span>
            </span>
            <MoneyInput value={co.freeAmount} onChange={co.setFreeAmount} large autoFocus className="[&_input]:border-0 [&_input]:px-6 [&_input]:focus:ring-0 [&_span]:left-0" />
          </label>
          <div className="flex items-center justify-between bg-surface px-4 py-3 text-[16px] font-semibold">
            <span>{t("checkout.totalValue")}</span>
            <span className="tnum">{fmt.cop(total)}</span>
          </div>
        </div>
      ) : null}

      {!quote && status === "PAID" ? <PaymentSection co={co} compact={compact} /> : null}
    </>
  );
}

/** Discount, customer, due date / quote fields and extras. `totals` adds the subtotal/discount box. */
export function CheckoutSecondary({ mode, co, compact, initialClient, totals = true }: Props & { initialClient?: PartyBrief | null; totals?: boolean }) {
  const t = useTranslations("sales");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const [more, setMore] = useState(false);
  const { quote, today, date, status, total, subtotal, disc } = co;
  const credit = status === "CREDIT" && !quote;
  return (
    <>
      <Field label={tCommon("discount")}>
        <div className="flex items-center gap-3">
          <div className={cn("relative", compact ? "w-24" : "flex-1")}>
            <input inputMode="decimal" className={cn(inputClass, "pr-8 tnum", compact && "h-11")} placeholder="0" value={co.pct} onChange={(e) => co.onPct(e.target.value)} />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted">%</span>
          </div>
          <span className="text-xl font-semibold text-muted">=</span>
          <MoneyInput className={cn("flex-1", compact && "[&_input]:h-11")} value={co.discount} onChange={co.onDiscount} />
        </div>
      </Field>

      <Field label={t("checkout.client")} required={credit}>
        <PartyPicker kind="client" initial={initialClient} value={co.clientId} onChange={co.setClientId} />
      </Field>
      {credit && co.clientId ? <CreditInfo clientId={co.clientId} total={total} /> : null}

      {credit ? (
        <Field label={t("checkout.dueDate")} hint={t("checkout.dueDateHint")}>
          <input type="date" className={inputClass} value={co.dueDate} min={date} onChange={(e) => co.setDueDate(e.target.value)} />
        </Field>
      ) : null}

      {quote ? (
        <>
          <Field label={t("checkout.validUntil")}>
            <input type="date" className={inputClass} value={co.validUntil} min={today} onChange={(e) => co.setValidUntil(e.target.value)} />
          </Field>
          <Field label={t("checkout.quoteNotes")}>
            <textarea className={cn(inputClass, "h-24 py-3")} value={co.notes} onChange={(e) => co.setNotes(e.target.value)} maxLength={500} placeholder={t("checkout.quoteNotesPlaceholder")} />
          </Field>
        </>
      ) : (
        <div className="rounded-2xl border border-line bg-card">
          <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className={cn("flex w-full items-center justify-between px-4 font-semibold", compact ? "py-3 text-[15px]" : "py-4 text-[16px]")}>
            {t("checkout.moreOptions")} <ChevronDown size={20} className={cn("transition", more && "rotate-180")} />
          </button>
          {more ? (
            <div className="space-y-4 border-t border-line px-4 py-4">
              <Field label={t("checkout.concept")}>
                <input className={inputClass} value={co.description} onChange={(e) => co.setDescription(e.target.value)} maxLength={200} placeholder={mode === "free" ? t("checkout.conceptFreePlaceholder") : t("checkout.conceptProductsPlaceholder")} />
              </Field>
              <Field label={tCommon("notes")}>
                <textarea className={cn(inputClass, "h-20 py-3")} value={co.notes} onChange={(e) => co.setNotes(e.target.value)} maxLength={500} />
              </Field>
            </div>
          ) : null}
        </div>
      )}

      {totals && disc > 0 ? (
        <div className="space-y-1 rounded-2xl bg-card p-4 text-[15px] md:border md:border-line">
          <div className="flex justify-between text-muted">
            <span>{tCommon("subtotal")}</span>
            <span className="tnum">{fmt.cop(subtotal)}</span>
          </div>
          <div className="flex justify-between text-muted">
            <span>{tCommon("discount")}</span>
            <span className="tnum">-{fmt.cop(disc)}</span>
          </div>
          <div className="flex justify-between font-bold">
            <span>{tCommon("total")}</span>
            <span className="tnum">{fmt.cop(total)}</span>
          </div>
        </div>
      ) : null}
    </>
  );
}

/** Submit error; the credit-limit one gets its own explanation. */
export function CheckoutError({ co }: { co: CheckoutApi }) {
  const t = useTranslations("sales");
  return co.error?.code === "CREDIT_LIMIT" ? (
    <div role="alert" className="flex gap-3 rounded-2xl border border-expense/40 bg-expense-soft p-4 text-[15px] text-expense">
      <AlertCircle size={20} className="mt-0.5 shrink-0" />
      <div>
        <p className="font-semibold">{t("credit.limitTitle")}</p>
        <p className="mt-0.5">{co.error.message}</p>
      </div>
    </div>
  ) : (
    <ErrorText>{co.error?.message}</ErrorText>
  );
}
