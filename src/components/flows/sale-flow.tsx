"use client";

import type { PaymentMethod } from "@prisma/client";
import { AlertCircle, ArrowLeft, ChevronDown, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { useFmt } from "@/i18n/client";
import { PAYMENT_METHODS, UNIT_DECIMALS } from "@/lib/catalog";
import { send } from "@/lib/client-api";
import type { PartyBrief, ProductDTO } from "@/server/queries";
import { PartyPicker } from "../forms/party-picker";
import { MethodGrid } from "../forms/method-grid";
import { ProductThumb } from "../product-thumb";
import { useApp } from "../shell/app-provider";
import { Badge, cn, ErrorText, Field, InfoBanner, inputClass, StickyFooter, SummaryButton } from "../ui/core";
import { EmptyState } from "../ui/empty-state";
import { Chips, MoneyInput, PillToggle, Stepper } from "../ui/inputs";

type Mode = "products" | "free" | "quote";
type Step = "select" | "confirm" | "checkout";
export type CartLine = { productId: string; quantity: number; unitPrice: number };

const lineTotal = (q: number, p: number) => Math.round((Math.round(q * 1000) * p) / 1000);
const isLow = (p: ProductDTO) => p.trackStock && p.stockQty <= p.lowStockThreshold;

function Header({ title, onBack, backHref }: { title: string; onBack?: () => void; backHref?: string }) {
  const tCommon = useTranslations("common");
  const cls = "flex h-11 w-11 items-center justify-center rounded-full hover:bg-black/5 md:h-9 md:w-9 md:border md:border-line md:bg-white";
  return (
    <header className="sticky top-0 z-30 bg-brand md:static md:bg-transparent">
      <div className="flex h-16 items-center gap-2 px-2 md:h-auto md:px-0 md:pb-2 md:pt-7">
        {onBack ? (
          <button type="button" onClick={onBack} className={cls} aria-label={tCommon("back")}>
            <ArrowLeft size={22} />
          </button>
        ) : (
          <Link href={backHref ?? "/balance"} className={cls} aria-label={tCommon("back")}>
            <ArrowLeft size={22} />
          </Link>
        )}
        <h1 className="truncate text-lg font-bold md:text-2xl md:tracking-tight">{title}</h1>
      </div>
    </header>
  );
}

export function SaleFlow({
  products,
  initialClient,
  mode,
  initialCart = [],
  initialClientId,
  initialDebt,
  quoteId,
  defaultDate,
}: {
  products: ProductDTO[];
  initialClient?: PartyBrief | null;
  mode: Mode;
  initialCart?: CartLine[];
  initialClientId?: string;
  initialDebt?: boolean;
  quoteId?: string;
  defaultDate?: string;
}) {
  const router = useRouter();
  const { today, toast } = useApp();
  const t = useTranslations("sales");
  const ti = useTranslations("inventory");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const [step, setStep] = useState<Step>(mode === "free" ? "checkout" : initialCart.length ? "confirm" : "select");
  const [cart, setCart] = useState<Record<string, CartLine>>(() => Object.fromEntries(initialCart.map((l) => [l.productId, l])));
  // Warn before closing/reloading the tab with an unsaved cart.
  const hasCart = Object.keys(cart).length > 0;
  useEffect(() => {
    if (!hasCart) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [hasCart]);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<"all" | "low">("all");

  // checkout state
  const [status, setStatus] = useState<"PAID" | "CREDIT">(initialDebt ? "CREDIT" : "PAID");
  const [date, setDate] = useState(defaultDate ?? today);
  const [editDate, setEditDate] = useState(false);
  const [payCount, setPayCount] = useState(1);
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [split, setSplit] = useState<{ method: PaymentMethod; amount: number | null }[]>([]);
  const [discount, setDiscount] = useState<number | null>(null);
  const [pct, setPct] = useState("");
  const [clientId, setClientId] = useState(initialClientId ?? "");
  const [freeAmount, setFreeAmount] = useState<number | null>(null);
  const [more, setMore] = useState(false);
  const [description, setDescription] = useState("");
  const [notes, setNotes] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const lines = Object.values(cart).filter((l) => l.quantity > 0 && byId.has(l.productId));
  const count = lines.length;
  const subtotal = mode === "free" ? (freeAmount ?? 0) : lines.reduce((s, l) => s + lineTotal(l.quantity, l.unitPrice), 0);
  const disc = Math.min(discount ?? 0, subtotal);
  const total = subtotal - disc;

  const setQty = (p: ProductDTO, quantity: number) =>
    setCart((c) => ({ ...c, [p.id]: { productId: p.id, unitPrice: c[p.id]?.unitPrice ?? p.salePrice, quantity } }));
  const remove = (id: string) =>
    setCart((c) => {
      const n = { ...c };
      delete n[id];
      return n;
    });

  function choosePayCount(n: number) {
    setPayCount(n);
    if (n > 1) {
      const each = Math.floor(total / n);
      setSplit(Array.from({ length: n }, (_, i) => ({ method: (i === 0 ? "CASH" : i === 1 ? "TRANSFER" : "NEQUI") as PaymentMethod, amount: i === n - 1 ? total - each * (n - 1) : each })));
    }
  }
  const splitSum = split.reduce((s, p) => s + (p.amount ?? 0), 0);

  function onPct(v: string) {
    const clean = v.replace(/[^\d.,]/g, "").replace(",", ".");
    setPct(clean);
    const n = Math.min(100, Number(clean) || 0);
    setDiscount(clean ? Math.round((subtotal * n) / 100) : null);
  }
  function onDiscount(v: number | null) {
    setDiscount(v);
    setPct(v && subtotal ? String(Math.round((v / subtotal) * 1000) / 10) : "");
  }

  async function submit() {
    setError(null);
    if (mode === "quote") {
      setBusy(true);
      const { data, error } = await send<{ id: string; number: number }>("POST", "/api/quotes", {
        clientId: clientId || null,
        items: lines,
        discount: disc,
        notes: notes || null,
        validUntil: validUntil || null,
      });
      setBusy(false);
      if (error || !data) return setError(error ?? tCommon("error"));
      toast(t("toast.quoteCreated", { number: data.number }));
      router.push(`/cotizaciones/${data.id}`);
      router.refresh();
      return;
    }
    if (total <= 0) return setError(mode === "free" ? t("errors.enterValue") : t("errors.totalPositive"));
    if (status === "CREDIT" && !clientId) return setError(t("errors.selectDebtor"));
    if (status === "PAID" && payCount > 1 && splitSum !== total) return setError(t("errors.paymentsMismatch", { sum: fmt.cop(splitSum), total: fmt.cop(total) }));

    setBusy(true);
    const { data, error } = await send<{ id: string; number: number }>("POST", "/api/sales", {
      mode: mode === "free" ? "free" : "products",
      date,
      status,
      items: mode === "free" ? [] : lines,
      amount: mode === "free" ? freeAmount : null,
      discount: disc,
      payments: status === "PAID" ? (payCount > 1 ? split.map((s) => ({ method: s.method, amount: s.amount ?? 0 })) : [{ method, amount: total }]) : undefined,
      clientId: clientId || null,
      description: description || null,
      notes: notes || null,
      quoteId: quoteId ?? null,
    });
    setBusy(false);
    if (error || !data) return setError(error ?? tCommon("error"));
    toast(t("toast.saleCreated", { number: data.number, amount: fmt.cop(total) }));
    router.push(status === "CREDIT" ? `/deudas/cobrar/${clientId}` : `/balance?periodo=dia&fecha=${date}`);
    router.refresh();
  }

  // ───────────── Step 1: select products ─────────────
  if (step === "select") {
    const shown = products.filter((p) => (filter === "all" || isLow(p)) && (!q || p.name.toLowerCase().includes(q.toLowerCase()) || p.sku?.toLowerCase().includes(q.toLowerCase())));
    return (
      <div className="flex min-h-dvh flex-col md:min-h-0">
        <Header title={t("select.title")} backHref={mode === "quote" ? "/cotizaciones" : "/balance"} />
        <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
          <div className="relative">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
            <input className={cn(inputClass, "pl-11")} placeholder={t("select.searchPlaceholder")} value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="mt-3">
            <Chips
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: ti("list.filterAll") },
                { value: "low", label: ti("list.filterLow"), icon: <AlertCircle size={16} /> },
              ]}
            />
          </div>
          {products.length === 0 ? (
            <EmptyState title={t("select.noProductsTitle")} message={t("select.noProductsBody")} action={<Link href="/inventario/nuevo" className="font-semibold underline">{ti("list.createProduct")}</Link>} />
          ) : (
            <ul className="mt-4 grid gap-3 pb-4 md:grid-cols-2">
              {shown.map((p) => {
                const qty = cart[p.id]?.quantity ?? 0;
                const out = p.trackStock && p.stockQty <= 0;
                return (
                  <li key={p.id} className={cn("flex gap-3 rounded-2xl border bg-white p-3 transition", qty > 0 ? "border-ink shadow-card" : "border-line-strong/70", out && "opacity-60")}>
                    <ProductThumb imageId={p.imageId} name={p.name} size="lg" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start gap-2">
                        <p className="min-w-0 flex-1 truncate text-[16px] font-medium">{p.name}</p>
                        {isLow(p) ? <AlertCircle size={18} className="shrink-0 text-expense" /> : null}
                      </div>
                      <div className="mt-1">
                        {p.trackStock ? (
                          <Badge tone={out || isLow(p) ? "expense" : "income"}>{out ? ti("badge.soldOut") : UNIT_DECIMALS[p.unit] ? ti("qtyUnit", { qty: fmt.qty(p.stockQty), unit: tc(`unitShort.${p.unit}`) }) : ti("badge.available", { count: p.stockQty, qty: fmt.qty(p.stockQty) })}</Badge>
                        ) : (
                          <Badge tone="info">{ti("badge.service")}</Badge>
                        )}
                      </div>
                      <div className="mt-2 flex items-end justify-between gap-2">
                        <p className="text-[17px] font-bold tnum">
                          {fmt.cop(p.salePrice)}
                          {UNIT_DECIMALS[p.unit] ? <span className="text-xs font-medium text-muted"> /{tc(`unitShort.${p.unit}`)}</span> : null}
                        </p>
                        <Stepper size="sm" value={qty} onChange={(n) => setQty(p, n)} max={p.trackStock ? p.stockQty : undefined} decimals={UNIT_DECIMALS[p.unit]} label={tCommon("quantity")} />
                      </div>
                    </div>
                  </li>
                );
              })}
              {shown.length === 0 ? <li className="col-span-full py-10 text-center text-sm text-muted">{tCommon("noResults")}</li> : null}
            </ul>
          )}
          <StickyFooter>
            <SummaryButton count={count} label={t("select.addProducts")} amount={fmt.cop(subtotal)} disabled={count === 0} onClick={() => setStep("confirm")} />
          </StickyFooter>
        </div>
      </div>
    );
  }

  // ───────────── Step 2: confirm prices & quantities ─────────────
  if (step === "confirm") {
    return (
      <div className="flex min-h-dvh flex-col md:min-h-0">
        <Header title={t("confirm.title")} onBack={() => setStep("select")} />
        <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
          <InfoBanner>{mode === "quote" ? t("confirm.quoteNoStock") : t("confirm.saleDeductsStock")}</InfoBanner>
          <ul className="mt-2 divide-y divide-line">
            {lines.map((l) => {
              const p = byId.get(l.productId)!;
              const decimals = UNIT_DECIMALS[p.unit];
              const qtyText = fmt.qty(l.quantity);
              return (
                <li key={l.productId} className="py-5">
                  <div className="flex items-center gap-3">
                    <ProductThumb imageId={p.imageId} name={p.name} size="sm" />
                    <p className="min-w-0 flex-1 truncate text-[16px]">{p.name}</p>
                    <button type="button" onClick={() => remove(l.productId)} className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-expense/70 text-expense hover:bg-expense-soft" aria-label={t("confirm.removeItem", { name: p.name })}>
                      <Trash2 size={18} />
                    </button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <Field label={tCommon("quantity")} required>
                      <Stepper value={l.quantity} onChange={(n) => setQty(p, n)} min={0} max={mode !== "quote" && p.trackStock ? p.stockQty : undefined} decimals={decimals} label={tCommon("quantity")} />
                    </Field>
                    <Field label={t("confirm.unitPrice")} required>
                      <MoneyInput value={l.unitPrice} onChange={(v) => setCart((c) => ({ ...c, [p.id]: { ...l, unitPrice: v ?? 0 } }))} />
                    </Field>
                  </div>
                  <p className="mt-3 text-[15px] text-ink-soft">
                    {decimals ? t("confirm.priceForMeasure", { qty: qtyText, unit: tc(`unitShort.${p.unit}`) }) : t("confirm.priceForUnits", { count: l.quantity, qty: qtyText })} <span className="font-semibold tnum">{fmt.cop(lineTotal(l.quantity, l.unitPrice))}</span>
                  </p>
                </li>
              );
            })}
          </ul>
          {count === 0 ? <EmptyState compact title={t("confirm.emptyTitle")} message={t("confirm.emptyBody")} /> : null}
          <StickyFooter>
            <SummaryButton count={count} label={tCommon("confirm")} amount={fmt.cop(subtotal)} disabled={count === 0 || subtotal <= 0} onClick={() => setStep("checkout")} />
          </StickyFooter>
        </div>
      </div>
    );
  }

  // ───────────── Step 3: checkout ─────────────
  const quote = mode === "quote";
  return (
    <div className="flex min-h-dvh flex-col md:min-h-0">
      <Header title={quote ? t("checkout.newQuote") : t("checkout.newSale")} onBack={mode === "free" ? undefined : () => setStep("confirm")} backHref="/balance" />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 md:px-0">
        {!quote ? (
          <PillToggle
            value={status}
            onChange={setStatus}
            options={[
              { value: "PAID", label: t("checkout.paid") },
              { value: "CREDIT", label: t("checkout.debt"), tone: "expense" },
            ]}
          />
        ) : null}
        {status === "CREDIT" && !quote ? <InfoBanner>{t("checkout.debtBanner")}</InfoBanner> : null}

        {!quote ? (
          <div className="flex items-center justify-between gap-3">
            {editDate ? (
              <input type="date" className={inputClass} value={date} max={today} onChange={(e) => setDate(e.target.value)} autoFocus onBlur={() => setEditDate(false)} />
            ) : (
              <>
                <p className="text-[16px]">
                  <span className="font-semibold">{t("checkout.saleDate")}</span> {date === today ? t("checkout.todayDate", { date: fmt.dayMonthLong(date) }) : fmt.dayMonthLong(date)}
                </p>
                <button type="button" onClick={() => setEditDate(true)} className="text-[15px] font-medium underline underline-offset-2">
                  {tCommon("edit")}
                </button>
              </>
            )}
          </div>
        ) : null}

        {mode === "free" ? (
          <div className="overflow-hidden rounded-2xl border border-line bg-white">
            <label className="block px-4 pt-3">
              <span className="text-[15px] font-medium">
                {t("checkout.value")} <span className="text-expense">*</span>
              </span>
              <MoneyInput value={freeAmount} onChange={setFreeAmount} large autoFocus className="[&_input]:border-0 [&_input]:px-6 [&_input]:focus:ring-0 [&_span]:left-0" />
            </label>
            <div className="flex items-center justify-between bg-surface px-4 py-3 text-[16px] font-semibold">
              <span>{t("checkout.totalValue")}</span>
              <span className="tnum">{fmt.cop(total)}</span>
            </div>
          </div>
        ) : null}

        {!quote && status === "PAID" ? (
          <div>
            <p className="mb-3 text-[16px] font-semibold">
              {t("checkout.paymentsTitle")} <span className="text-expense">*</span>
            </p>
            <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => choosePayCount(n)}
                  className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border text-lg font-semibold tnum transition", payCount === n ? "border-brand bg-brand" : "border-line-strong bg-white hover:border-ink/40")}
                >
                  {n}
                </button>
              ))}
            </div>
            {payCount === 1 ? (
              <MethodGrid value={method} onChange={setMethod} />
            ) : (
              <div className="space-y-2">
                {split.map((s, i) => (
                  <div key={i} className="flex gap-2">
                    <select
                      aria-label={t("checkout.paymentMethodAria", { n: i + 1 })}
                      className={cn(inputClass, "w-[46%] px-3")}
                      value={s.method}
                      onChange={(e) => setSplit((arr) => arr.map((x, j) => (j === i ? { ...x, method: e.target.value as PaymentMethod } : x)))}
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {tc(`methodShort.${m}`)}
                        </option>
                      ))}
                    </select>
                    <MoneyInput className="flex-1" value={s.amount} onChange={(v) => setSplit((arr) => arr.map((x, j) => (j === i ? { ...x, amount: v } : x)))} />
                  </div>
                ))}
                <p className={cn("text-right text-sm font-medium", splitSum === total ? "text-income" : "text-expense")}>
                  {splitSum === total ? t("checkout.paymentsComplete") : splitSum < total ? t("checkout.paymentsMissing", { amount: fmt.cop(total - splitSum) }) : t("checkout.paymentsOver", { amount: fmt.cop(splitSum - total) })}
                </p>
              </div>
            )}
          </div>
        ) : null}

        <Field label={tCommon("discount")}>
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <input inputMode="decimal" className={cn(inputClass, "pr-8 tnum")} placeholder="0" value={pct} onChange={(e) => onPct(e.target.value)} />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted">%</span>
            </div>
            <span className="text-xl font-semibold text-muted">=</span>
            <MoneyInput className="flex-1" value={discount} onChange={onDiscount} />
          </div>
        </Field>

        <Field label={t("checkout.client")} required={status === "CREDIT" && !quote}>
          <PartyPicker kind="client" initial={initialClient} value={clientId} onChange={setClientId} />
        </Field>

        {quote ? (
          <>
            <Field label={t("checkout.validUntil")}>
              <input type="date" className={inputClass} value={validUntil} min={today} onChange={(e) => setValidUntil(e.target.value)} />
            </Field>
            <Field label={t("checkout.quoteNotes")}>
              <textarea className={cn(inputClass, "h-24 py-3")} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder={t("checkout.quoteNotesPlaceholder")} />
            </Field>
          </>
        ) : (
          <div className="rounded-2xl border border-line bg-white">
            <button type="button" onClick={() => setMore((m) => !m)} className="flex w-full items-center justify-between px-4 py-4 text-[16px] font-semibold">
              {t("checkout.moreOptions")} <ChevronDown size={20} className={cn("transition", more && "rotate-180")} />
            </button>
            {more ? (
              <div className="space-y-4 border-t border-line px-4 py-4">
                <Field label={t("checkout.concept")}>
                  <input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder={mode === "free" ? t("checkout.conceptFreePlaceholder") : t("checkout.conceptProductsPlaceholder")} />
                </Field>
                <Field label={tCommon("notes")}>
                  <textarea className={cn(inputClass, "h-20 py-3")} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
                </Field>
              </div>
            ) : null}
          </div>
        )}

        {disc > 0 ? (
          <div className="space-y-1 rounded-2xl bg-white p-4 text-[15px]">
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

        <ErrorText>{error}</ErrorText>
        <StickyFooter>
          <SummaryButton count={mode === "free" ? undefined : count} label={quote ? t("checkout.createQuote") : t("checkout.createSale")} amount={fmt.cop(total)} disabled={total <= 0} busy={busy} onClick={submit} />
        </StickyFooter>
      </div>
    </div>
  );
}
