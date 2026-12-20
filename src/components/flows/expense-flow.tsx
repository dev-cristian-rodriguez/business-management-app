"use client";

import type { PaymentMethod } from "@prisma/client";
import { CalendarDays, Check, ChevronDown, PackagePlus, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFmt } from "@/i18n/client";
import { FREQUENCIES, UNIT_DECIMALS } from "@/lib/catalog";
import { send } from "@/lib/client-api";
import { MethodGrid } from "../forms/method-grid";
import type { ExpenseLookups, PartyBrief } from "@/server/queries";
import { PartyPicker } from "../forms/party-picker";
import { useApp } from "../shell/app-provider";
import { Button, cn, ErrorText, Field, FlowHeader, InfoBanner, inputClass, StickyFooter } from "../ui/core";
import { CategoryIcon } from "../ui/icons";
import { Chips, MoneyInput, PillToggle, Stepper } from "../ui/inputs";
import { Sheet } from "../ui/sheet";

export function ExpenseFlow({ lookups, initialSupplier, initialDebt, defaultDate }: { lookups: ExpenseLookups; initialSupplier?: PartyBrief | null; initialDebt?: boolean; defaultDate?: string }) {
  const router = useRouter();
  const { today, toast } = useApp();
  const t = useTranslations("expenses");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const [status, setStatus] = useState<"PAID" | "CREDIT">(initialDebt ? "CREDIT" : "PAID");
  const [date, setDate] = useState(defaultDate ?? today);
  const [categoryId, setCategoryId] = useState("");
  const [catOpen, setCatOpen] = useState(false);
  const [amount, setAmount] = useState<number | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [supplierId, setSupplierId] = useState(initialSupplier?.id ?? "");
  const [description, setDescription] = useState("");
  const [restock, setRestock] = useState<{ productId: string; quantity: number }[]>([]);
  const [repeat, setRepeat] = useState<"NONE" | "WEEKLY" | "BIWEEKLY" | "MONTHLY">("NONE");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const category = lookups.categories.find((c) => c.id === categoryId);
  const stockable = lookups.products;
  const estimated = restock.reduce((s, r) => s + Math.round((lookups.products.find((p) => p.id === r.productId)?.costPrice ?? 0) * r.quantity), 0);
  const valid = !!categoryId && !!amount && (status === "PAID" || !!supplierId);

  async function submit() {
    setError(null);
    if (!categoryId) return setError(t("errors.selectCategory"));
    if (!amount) return setError(t("errors.enterValue"));
    if (status === "CREDIT" && !supplierId) return setError(t("errors.selectSupplier"));
    setBusy(true);
    const { data, error } = await send<{ number: number }>("POST", "/api/expenses", {
      date,
      status,
      categoryId,
      amount,
      method,
      supplierId: supplierId || null,
      description: description || null,
      restock: category?.isPurchase ? restock.filter((r) => r.productId && r.quantity > 0) : [],
      repeat: repeat === "NONE" ? null : repeat,
    });
    setBusy(false);
    if (error || !data) return setError(error ?? tCommon("error"));
    toast(t(repeat !== "NONE" ? "toast.createdRecurring" : "toast.created", { number: data.number, amount: fmt.cop(amount) }));
    router.push(status === "CREDIT" ? `/deudas/pagar/${supplierId}` : `/balance?periodo=dia&fecha=${date}&tab=egresos`);
    router.refresh();
  }

  return (
    <div className="flex min-h-dvh flex-col md:min-h-0">
      <FlowHeader title={t("flow.title")} back="/balance" />
      <div className="flex flex-1 flex-col gap-5 px-4 pt-4 md:px-0">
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
            <input type="date" className={cn(inputClass, "absolute inset-0 opacity-0")} value={date} max={today} onChange={(e) => e.target.value && setDate(e.target.value)} aria-label={t("flow.date")} />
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

        <div className="overflow-hidden rounded-2xl border border-line bg-white">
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

        <Field label={t("flow.supplier")} required={status === "CREDIT"}>
          <PartyPicker kind="supplier" initial={initialSupplier} value={supplierId} onChange={setSupplierId} placeholder={t("flow.supplierPlaceholder")} />
        </Field>

        <Field label={t("flow.concept")}>
          <input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder={t("flow.conceptPlaceholder")} />
        </Field>

        <Field label={t("flow.repeat")} hint={repeat === "NONE" ? undefined : t("flow.repeatHint")}>
          <Chips
            value={repeat}
            onChange={setRepeat}
            options={[
              { value: "NONE", label: t("flow.noRepeat") },
              ...FREQUENCIES.map((f) => ({ value: f, label: tc(`frequency.${f}`) })),
            ]}
          />
        </Field>

        {category?.isPurchase && stockable.length > 0 ? (
          <div className="rounded-2xl border border-line bg-white p-4">
            <p className="flex items-center gap-2 text-[15px] font-semibold">
              <PackagePlus size={19} /> {t("flow.restockTitle")}
            </p>
            <p className="mt-0.5 text-sm text-muted">{t("flow.restockHint")}</p>
            <div className="mt-3 space-y-3">
              {restock.map((r, i) => {
                const p = lookups.products.find((x) => x.id === r.productId);
                return (
                  <div key={i} className="flex flex-wrap items-center gap-2">
                    <select className={cn(inputClass, "min-w-0 flex-1")} value={r.productId} onChange={(e) => setRestock((a) => a.map((x, j) => (j === i ? { ...x, productId: e.target.value } : x)))}>
                      <option value="">{t("flow.product")}</option>
                      {stockable.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <Stepper size="sm" value={r.quantity} min={0} decimals={p ? UNIT_DECIMALS[p.unit] : false} label={tCommon("quantity")} onChange={(n) => setRestock((a) => a.map((x, j) => (j === i ? { ...x, quantity: n } : x)))} />
                    <button type="button" onClick={() => setRestock((a) => a.filter((_, j) => j !== i))} className="flex h-11 w-11 items-center justify-center rounded-xl text-muted hover:bg-surface" aria-label={tCommon("remove")}>
                      <Trash2 size={18} />
                    </button>
                  </div>
                );
              })}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button variant="soft" size="sm" onClick={() => setRestock((a) => [...a, { productId: "", quantity: 1 }])}>
                  <Plus size={16} /> {t("flow.addProduct")}
                </Button>
                {estimated > 0 ? (
                  <button type="button" onClick={() => setAmount(estimated)} className="text-sm text-muted">
                    {t.rich("flow.estimatedCost", {
                      amount: fmt.cop(estimated),
                      b: (c) => <span className="font-semibold text-ink tnum">{c}</span>,
                      u: (c) => <span className="font-semibold text-ink underline">{c}</span>,
                    })}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        <ErrorText>{error}</ErrorText>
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
                  if (c.isPurchase && restock.length === 0 && stockable[0]) setRestock([{ productId: stockable[0].id, quantity: 1 }]);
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
