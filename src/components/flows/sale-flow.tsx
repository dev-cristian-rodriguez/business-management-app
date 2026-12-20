"use client";

import type { PaymentMethod } from "@prisma/client";
import { AlertCircle, ArrowLeft, ChevronDown, Search, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { PAYMENT_METHOD_SHORT, PAYMENT_METHODS, UNIT_LABEL } from "@/lib/catalog";
import { send } from "@/lib/client-api";
import { formatCOP, formatDayMonthLong, formatQty } from "@/lib/format";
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
  const cls = "flex h-11 w-11 items-center justify-center rounded-full hover:bg-black/5 md:h-9 md:w-9 md:border md:border-line md:bg-white";
  return (
    <header className="sticky top-0 z-30 bg-brand md:static md:bg-transparent">
      <div className="flex h-16 items-center gap-2 px-2 md:h-auto md:px-0 md:pb-2 md:pt-7">
        {onBack ? (
          <button type="button" onClick={onBack} className={cls} aria-label="Volver">
            <ArrowLeft size={22} />
          </button>
        ) : (
          <Link href={backHref ?? "/balance"} className={cls} aria-label="Volver">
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
      if (error || !data) return setError(error ?? "Error");
      toast(`Cotización #${data.number} creada`);
      router.push(`/cotizaciones/${data.id}`);
      router.refresh();
      return;
    }
    if (total <= 0) return setError(mode === "free" ? "Ingresa el valor de la venta" : "El total debe ser mayor a $0");
    if (status === "CREDIT" && !clientId) return setError("Selecciona el cliente que queda debiendo");
    if (status === "PAID" && payCount > 1 && splitSum !== total) return setError(`Los pagos suman ${formatCOP(splitSum)} y el total es ${formatCOP(total)}`);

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
    if (error || !data) return setError(error ?? "Error");
    toast(`Venta #${data.number} por ${formatCOP(total)} creada`);
    router.push(status === "CREDIT" ? `/deudas/cobrar/${clientId}` : `/balance?periodo=dia&fecha=${date}`);
    router.refresh();
  }

  // ───────────── Step 1: select products ─────────────
  if (step === "select") {
    const shown = products.filter((p) => (filter === "all" || isLow(p)) && (!q || p.name.toLowerCase().includes(q.toLowerCase()) || p.sku?.toLowerCase().includes(q.toLowerCase())));
    return (
      <div className="flex min-h-dvh flex-col md:min-h-0">
        <Header title="Seleccionar productos" backHref={mode === "quote" ? "/cotizaciones" : "/balance"} />
        <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
          <div className="relative">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
            <input className={cn(inputClass, "pl-11")} placeholder="Buscar por nombre o código" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div className="mt-3">
            <Chips
              value={filter}
              onChange={setFilter}
              options={[
                { value: "all", label: "Todas" },
                { value: "low", label: "Unidades bajas", icon: <AlertCircle size={16} /> },
              ]}
            />
          </div>
          {products.length === 0 ? (
            <EmptyState title="Aún no tienes productos" message="Crea tu inventario para vender seleccionando productos." action={<Link href="/inventario/nuevo" className="font-semibold underline">Crear producto</Link>} />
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
                          <Badge tone={out || isLow(p) ? "expense" : "income"}>{out ? "Agotado" : `${formatQty(p.stockQty)} ${UNIT_LABEL[p.unit].decimals ? UNIT_LABEL[p.unit].short : "disponibles"}`}</Badge>
                        ) : (
                          <Badge tone="info">Servicio</Badge>
                        )}
                      </div>
                      <div className="mt-2 flex items-end justify-between gap-2">
                        <p className="text-[17px] font-bold tnum">
                          {formatCOP(p.salePrice)}
                          {UNIT_LABEL[p.unit].decimals ? <span className="text-xs font-medium text-muted"> /{UNIT_LABEL[p.unit].short}</span> : null}
                        </p>
                        <Stepper size="sm" value={qty} onChange={(n) => setQty(p, n)} max={p.trackStock ? p.stockQty : undefined} decimals={UNIT_LABEL[p.unit].decimals} />
                      </div>
                    </div>
                  </li>
                );
              })}
              {shown.length === 0 ? <li className="col-span-full py-10 text-center text-sm text-muted">Sin resultados</li> : null}
            </ul>
          )}
          <StickyFooter>
            <SummaryButton count={count} label="Añadir productos" amount={formatCOP(subtotal)} disabled={count === 0} onClick={() => setStep("confirm")} />
          </StickyFooter>
        </div>
      </div>
    );
  }

  // ───────────── Step 2: confirm prices & quantities ─────────────
  if (step === "confirm") {
    return (
      <div className="flex min-h-dvh flex-col md:min-h-0">
        <Header title="Confirma precios y cantidades" onBack={() => setStep("select")} />
        <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
          <InfoBanner>{mode === "quote" ? "Las cotizaciones no descuentan unidades de tu inventario." : "Al crear la venta se descontarán las unidades seleccionadas de tu inventario."}</InfoBanner>
          <ul className="mt-2 divide-y divide-line">
            {lines.map((l) => {
              const p = byId.get(l.productId)!;
              const u = UNIT_LABEL[p.unit];
              return (
                <li key={l.productId} className="py-5">
                  <div className="flex items-center gap-3">
                    <ProductThumb imageId={p.imageId} name={p.name} size="sm" />
                    <p className="min-w-0 flex-1 truncate text-[16px]">{p.name}</p>
                    <button type="button" onClick={() => remove(l.productId)} className="flex h-11 w-11 items-center justify-center rounded-xl border-2 border-expense/70 text-expense hover:bg-expense-soft" aria-label={`Quitar ${p.name}`}>
                      <Trash2 size={18} />
                    </button>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <Field label="Cantidad" required>
                      <Stepper value={l.quantity} onChange={(n) => setQty(p, n)} min={0} max={mode !== "quote" && p.trackStock ? p.stockQty : undefined} decimals={u.decimals} />
                    </Field>
                    <Field label="Precio unitario" required>
                      <MoneyInput value={l.unitPrice} onChange={(v) => setCart((c) => ({ ...c, [p.id]: { ...l, unitPrice: v ?? 0 } }))} />
                    </Field>
                  </div>
                  <p className="mt-3 text-[15px] text-ink-soft">
                    Precio por {formatQty(l.quantity)} {u.decimals ? u.short : l.quantity === 1 ? "unidad" : "unidades"}: <span className="font-semibold tnum">{formatCOP(lineTotal(l.quantity, l.unitPrice))}</span>
                  </p>
                </li>
              );
            })}
          </ul>
          {count === 0 ? <EmptyState compact title="No hay productos" message="Vuelve y selecciona al menos uno." /> : null}
          <StickyFooter>
            <SummaryButton count={count} label="Confirmar" amount={formatCOP(subtotal)} disabled={count === 0 || subtotal <= 0} onClick={() => setStep("checkout")} />
          </StickyFooter>
        </div>
      </div>
    );
  }

  // ───────────── Step 3: checkout ─────────────
  const quote = mode === "quote";
  return (
    <div className="flex min-h-dvh flex-col md:min-h-0">
      <Header title={quote ? "Nueva cotización" : "Nueva venta"} onBack={mode === "free" ? undefined : () => setStep("confirm")} backHref="/balance" />
      <div className="flex flex-1 flex-col gap-6 px-4 pt-4 md:px-0">
        {!quote ? (
          <PillToggle
            value={status}
            onChange={setStatus}
            options={[
              { value: "PAID", label: "Pagado" },
              { value: "CREDIT", label: "Deuda", tone: "expense" },
            ]}
          />
        ) : null}
        {status === "CREDIT" && !quote ? <InfoBanner>Al finalizar te llevaremos a la sección &quot;Deudas&quot;.</InfoBanner> : null}

        {!quote ? (
          <div className="flex items-center justify-between gap-3">
            {editDate ? (
              <input type="date" className={inputClass} value={date} max={today} onChange={(e) => setDate(e.target.value)} autoFocus onBlur={() => setEditDate(false)} />
            ) : (
              <>
                <p className="text-[16px]">
                  <span className="font-semibold">Fecha de la venta :</span> {date === today ? `Hoy, ${formatDayMonthLong(date)}` : formatDayMonthLong(date)}
                </p>
                <button type="button" onClick={() => setEditDate(true)} className="text-[15px] font-medium underline underline-offset-2">
                  Editar
                </button>
              </>
            )}
          </div>
        ) : null}

        {mode === "free" ? (
          <div className="overflow-hidden rounded-2xl border border-line bg-white">
            <label className="block px-4 pt-3">
              <span className="text-[15px] font-medium">
                Valor <span className="text-expense">*</span>
              </span>
              <MoneyInput value={freeAmount} onChange={setFreeAmount} large autoFocus className="[&_input]:border-0 [&_input]:px-6 [&_input]:focus:ring-0 [&_span]:left-0" />
            </label>
            <div className="flex items-center justify-between bg-surface px-4 py-3 text-[16px] font-semibold">
              <span>Valor total</span>
              <span className="tnum">{formatCOP(total)}</span>
            </div>
          </div>
        ) : null}

        {!quote && status === "PAID" ? (
          <div>
            <p className="mb-3 text-[16px] font-semibold">
              Selecciona el número de pagos y su método <span className="text-expense">*</span>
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
                      aria-label={`Método del pago ${i + 1}`}
                      className={cn(inputClass, "w-[46%] px-3")}
                      value={s.method}
                      onChange={(e) => setSplit((arr) => arr.map((x, j) => (j === i ? { ...x, method: e.target.value as PaymentMethod } : x)))}
                    >
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m} value={m}>
                          {PAYMENT_METHOD_SHORT[m]}
                        </option>
                      ))}
                    </select>
                    <MoneyInput className="flex-1" value={s.amount} onChange={(v) => setSplit((arr) => arr.map((x, j) => (j === i ? { ...x, amount: v } : x)))} />
                  </div>
                ))}
                <p className={cn("text-right text-sm font-medium", splitSum === total ? "text-income" : "text-expense")}>
                  {splitSum === total ? "Pagos completos" : splitSum < total ? `Faltan ${formatCOP(total - splitSum)}` : `Sobran ${formatCOP(splitSum - total)}`}
                </p>
              </div>
            )}
          </div>
        ) : null}

        <Field label="Descuento">
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <input inputMode="decimal" className={cn(inputClass, "pr-8 tnum")} placeholder="0" value={pct} onChange={(e) => onPct(e.target.value)} />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted">%</span>
            </div>
            <span className="text-xl font-semibold text-muted">=</span>
            <MoneyInput className="flex-1" value={discount} onChange={onDiscount} />
          </div>
        </Field>

        <Field label={status === "CREDIT" && !quote ? "Cliente" : "Cliente"} required={status === "CREDIT" && !quote}>
          <PartyPicker kind="client" initial={initialClient} value={clientId} onChange={setClientId} />
        </Field>

        {quote ? (
          <>
            <Field label="Válida hasta">
              <input type="date" className={inputClass} value={validUntil} min={today} onChange={(e) => setValidUntil(e.target.value)} />
            </Field>
            <Field label="Notas para el cliente">
              <textarea className={cn(inputClass, "h-24 py-3")} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Condiciones, tiempos de entrega..." />
            </Field>
          </>
        ) : (
          <div className="rounded-2xl border border-line bg-white">
            <button type="button" onClick={() => setMore((m) => !m)} className="flex w-full items-center justify-between px-4 py-4 text-[16px] font-semibold">
              Más opciones <ChevronDown size={20} className={cn("transition", more && "rotate-180")} />
            </button>
            {more ? (
              <div className="space-y-4 border-t border-line px-4 py-4">
                <Field label="Concepto">
                  <input className={inputClass} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder={mode === "free" ? "Dale un nombre a esta venta" : "Se genera con los productos"} />
                </Field>
                <Field label="Notas">
                  <textarea className={cn(inputClass, "h-20 py-3")} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
                </Field>
              </div>
            ) : null}
          </div>
        )}

        {disc > 0 ? (
          <div className="space-y-1 rounded-2xl bg-white p-4 text-[15px]">
            <div className="flex justify-between text-muted">
              <span>Subtotal</span>
              <span className="tnum">{formatCOP(subtotal)}</span>
            </div>
            <div className="flex justify-between text-muted">
              <span>Descuento</span>
              <span className="tnum">-{formatCOP(disc)}</span>
            </div>
            <div className="flex justify-between font-bold">
              <span>Total</span>
              <span className="tnum">{formatCOP(total)}</span>
            </div>
          </div>
        ) : null}

        <ErrorText>{error}</ErrorText>
        <StickyFooter>
          <SummaryButton count={mode === "free" ? undefined : count} label={quote ? "Crear cotización" : "Crear venta"} amount={formatCOP(total)} disabled={total <= 0} busy={busy} onClick={submit} />
        </StickyFooter>
      </div>
    </div>
  );
}
