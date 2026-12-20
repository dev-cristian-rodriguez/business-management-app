"use client";

import type { PaymentMethod } from "@prisma/client";
import { CalendarDays, Check, ChevronDown } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useFmt } from "@/i18n/client";
import { FREQUENCIES } from "@/lib/catalog";
import { uuid } from "@/lib/outbox";
import { MethodGrid } from "../forms/methodGrid";
import type { ExpenseLookups, PartyBrief } from "@/server/queries";
import { PartyPicker } from "../forms/partyPicker";
import { useApp } from "../shell/appProvider";
import { Button, cn, ErrorText, Field, FlowHeader, InfoBanner, inputClass, StickyFooter } from "../ui/core";
import { RestockSection, type RestockLine } from "./expense/restockSection";
import { submitOrQueue } from "./resilientSubmit";
import { CategoryIcon } from "../ui/icons";
import { Chips, MoneyInput, PillToggle } from "../ui/inputs";
import { Sheet } from "../ui/sheet";

type Props = {
  lookups: ExpenseLookups;
  initialSupplier?: PartyBrief | null;
  initialDebt?: boolean;
  defaultDate?: string;
};

/** New expense. When a submit is queued offline the form is remounted (fresh state, new clientRef). */
export function ExpenseFlow(props: Props) {
  const [run, setRun] = useState(0);
  return <ExpenseForm key={run} {...props} onQueued={() => setRun((n) => n + 1)} />;
}

function ExpenseForm({ lookups, initialSupplier, initialDebt, defaultDate, onQueued }: Props & { onQueued: () => void }) {
  const router = useRouter();
  const { today, toast, session } = useApp();
  const t = useTranslations("expenses");
  const ts = useTranslations("sales");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const [status, setStatus] = useState<"PAID" | "CREDIT">(initialDebt ? "CREDIT" : "PAID");
  const [date, setDate] = useState(defaultDate ?? today);
  const [dueDate, setDueDate] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [catOpen, setCatOpen] = useState(false);
  const [amount, setAmount] = useState<number | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [supplierId, setSupplierId] = useState(initialSupplier?.id ?? "");
  const [description, setDescription] = useState("");
  const [restock, setRestock] = useState<RestockLine[]>([]);
  const [repeat, setRepeat] = useState<"NONE" | "WEEKLY" | "BIWEEKLY" | "MONTHLY">("NONE");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // One id per expense being entered, kept across retries: the server records it once.
  const clientRef = useRef<string | null>(null);

  const category = lookups.categories.find((c) => c.id === categoryId);
  const valid = !!categoryId && !!amount && (status === "PAID" || !!supplierId);

  async function submit() {
    setError(null);
    if (!categoryId) return setError(t("errors.selectCategory"));
    if (!amount) return setError(t("errors.enterValue"));
    if (status === "CREDIT" && !supplierId) return setError(t("errors.selectSupplier"));
    clientRef.current ??= uuid();
    const body = {
      clientRef: clientRef.current,
      date,
      status,
      categoryId,
      amount,
      method,
      supplierId: supplierId || null,
      description: description || null,
      dueDate: status === "CREDIT" && dueDate ? dueDate : null,
      restock: category?.isPurchase ? restock.filter((r) => r.quantity > 0).map((r) => ({ productId: r.product.id, quantity: r.quantity })) : [],
      repeat: repeat === "NONE" ? null : repeat,
    };
    setBusy(true);
    const r = await submitOrQueue<{ number: number }>({
      kind: "expense",
      url: "/api/expenses",
      body,
      amount,
      businessId: session.business.id,
      userId: session.user.id,
      fallbackError: tCommon("error"),
    });
    setBusy(false);
    if ("queued" in r) {
      toast(ts("outbox.savedOffline"));
      return onQueued();
    }
    if ("error" in r) return setError(r.error);
    toast(
      t(repeat !== "NONE" ? "toast.createdRecurring" : "toast.created", {
        number: r.data.number,
        amount: fmt.cop(amount),
      }),
    );
    router.push(status === "CREDIT" ? `/debts/payable/${supplierId}` : `/balance?period=day&date=${date}&tab=expenses`);
    router.refresh();
  }

  return (
    <div className="flex min-h-dvh flex-col md:min-h-0">
      <FlowHeader title={t("flow.title")} back="/balance" />
      {/* Mobile: one column. Desktop: a two-column card (what and how it's paid | who, extras, submit). */}
      <div className="flex flex-1 flex-col gap-5 px-4 pt-4 md:mt-2 md:grid md:flex-none md:grid-cols-2 md:grid-rows-[auto_1fr] md:items-start md:[&>*:last-child]:mt-0 md:gap-x-10 md:gap-y-5 md:rounded-3xl md:border md:border-line md:bg-card md:p-8 md:shadow-card">
        <div className="flex flex-col gap-5 md:row-span-2">
          <PillToggle
            value={status}
            onChange={setStatus}
            options={[
              { value: "PAID", label: t("flow.paid"), tone: "expense" },
              { value: "CREDIT", label: t("flow.debt"), tone: "ink" },
            ]}
          />
          {status === "CREDIT" ? <InfoBanner>{t("flow.debtBanner")}</InfoBanner> : null}

          <Field label={t("flow.date")} required>
            <div className="relative">
              <input
                type="date"
                className={cn(inputClass, "absolute inset-0 opacity-0")}
                value={date}
                max={today}
                onChange={(e) => e.target.value && setDate(e.target.value)}
                aria-label={t("flow.date")}
              />
              <div className={cn(inputClass, "pointer-events-none flex items-center justify-between")}>
                <span>{date === today ? t("flow.todayDate", { date: fmt.dayMonthLong(date) }) : fmt.dayMonthLong(date)}</span>
                <CalendarDays size={20} />
              </div>
            </div>
          </Field>

          <Field label={t("flow.category")} required>
            <button type="button" onClick={() => setCatOpen(true)} className={cn(inputClass, "flex items-center gap-3 text-left")}>
              {category ? <CategoryIcon icon={category.icon} className="text-expense" /> : null}
              <span className={cn("flex-1 truncate", !category && "text-subtle")}>{category?.name ?? t("flow.selectOption")}</span>
              <ChevronDown size={20} />
            </button>
          </Field>

          <div className="overflow-hidden rounded-2xl border border-line bg-card">
            <label className="block px-4 pt-3">
              <span className="text-[15px] font-medium">
                {t("flow.value")} <span className="text-expense">*</span>
              </span>
              <MoneyInput value={amount} onChange={setAmount} large className="[&_input]:border-0 [&_input]:px-6 [&_input]:focus:ring-0 [&_span]:left-0" />
            </label>
            <div className="flex items-center justify-between bg-surface px-4 py-3 text-[16px] font-semibold">
              <span>{t("flow.totalValue")}</span>
              <span className="tnum">{fmt.cop(amount ?? 0)}</span>
            </div>
          </div>

          {status === "PAID" ? (
            <Field label={t("flow.method")} required>
              <MethodGrid value={method} onChange={setMethod} />
            </Field>
          ) : null}
        </div>

        <div className="flex flex-col gap-5">
          <Field label={t("flow.supplier")} required={status === "CREDIT"}>
            <PartyPicker kind="supplier" initial={initialSupplier} value={supplierId} onChange={setSupplierId} placeholder={t("flow.supplierPlaceholder")} />
          </Field>

          {status === "CREDIT" ? (
            <Field label={t("flow.dueDate")} hint={t("flow.dueDateHint")}>
              <input type="date" className={inputClass} value={dueDate} min={date} onChange={(e) => setDueDate(e.target.value)} />
            </Field>
          ) : null}

          <Field label={t("flow.concept")}>
            <input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder={t("flow.conceptPlaceholder")} />
          </Field>

          <Field label={t("flow.repeat")} hint={repeat === "NONE" ? undefined : t("flow.repeatHint")}>
            <Chips
              value={repeat}
              onChange={setRepeat}
              options={[
                { value: "NONE", label: t("flow.noRepeat") },
                ...FREQUENCIES.map((f) => ({
                  value: f,
                  label: tc(`frequency.${f}`),
                })),
              ]}
            />
          </Field>

          {category?.isPurchase && lookups.hasStockable ? <RestockSection lines={restock} onChange={setRestock} onUseEstimate={setAmount} /> : null}

          <ErrorText>{error}</ErrorText>
        </div>
        <StickyFooter>
          <Button size="lg" className="w-full" disabled={!valid || busy} onClick={submit}>
            {busy ? tCommon("saving") : t("flow.create")}
          </Button>
        </StickyFooter>
      </div>

      <Sheet open={catOpen} onClose={() => setCatOpen(false)} title={t("flow.category")}>
        <ul className="grid gap-1">
          {lookups.categories.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => {
                  setCategoryId(c.id);
                  setCatOpen(false);
                }}
                className={cn("flex w-full items-center gap-3 rounded-xl p-3 text-left transition hover:bg-surface", c.id === categoryId && "bg-surface")}
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-expense-soft text-expense">
                  <CategoryIcon icon={c.icon} />
                </span>
                <span className="flex-1 font-medium">{c.name}</span>
                {c.id === categoryId ? <Check size={18} /> : null}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  );
}
