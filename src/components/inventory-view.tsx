"use client";

import { AlertCircle, ArrowDownUp, Check, ChevronRight, Copy, History, Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { UNIT_LABEL } from "@/lib/catalog";
import { send } from "@/lib/client-api";
import { formatCOP, formatQty } from "@/lib/format";
import type { InventorySort, ProductDTO } from "@/server/queries";
import { ProductThumb } from "./product-thumb";
import { useApp } from "./shell/app-provider";
import { Badge, Button, ButtonLink, cn, inputClass } from "./ui/core";
import { EmptyState } from "./ui/empty-state";
import { Chips, Stepper } from "./ui/inputs";
import { Sheet } from "./ui/sheet";

const SORTS: { value: InventorySort; label: string }[] = [
  { value: "name", label: "Nombre (A-Z)" },
  { value: "stock", label: "Menos unidades primero" },
  { value: "price", label: "Mayor precio primero" },
  { value: "recent", label: "Actualizados recientemente" },
];
const low = (p: ProductDTO) => p.trackStock && p.stockQty <= p.lowStockThreshold;

function stockBadge(p: ProductDTO) {
  if (!p.trackStock) return <Badge tone="info">Servicio</Badge>;
  const u = UNIT_LABEL[p.unit];
  const text = p.stockQty <= 0 ? "Agotado" : `${formatQty(p.stockQty)} ${u.decimals ? u.short : "disponibles"}`;
  return <Badge tone={low(p) ? "expense" : "income"} className="text-[13px]">{text}</Badge>;
}

export function InventoryView({ products, hasMore, matching, limit, lowOnly, sort, q, canEdit }: { products: ProductDTO[]; hasMore: boolean; matching: number; limit: number; lowOnly: boolean; sort: InventorySort; q: string; canEdit: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { toast } = useApp();
  const [query, setQuery] = useState(q);
  const [sortOpen, setSortOpen] = useState(false);
  const [selected, setSelected] = useState<ProductDTO | null>(null);
  const [qty, setQty] = useState(0);
  const [busy, setBusy] = useState(false);

  const push = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    router.replace(`${pathname}${p.size ? `?${p}` : ""}`, { scroll: false });
  };
  useEffect(() => {
    if (query === q) return;
    const t = setTimeout(() => push({ q: query || null, limite: null }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  function open(p: ProductDTO) {
    setSelected(p);
    setQty(p.stockQty);
  }
  async function updateUnits() {
    if (!selected) return;
    setBusy(true);
    const { error } = await send("POST", `/api/products/${selected.id}/stock`, { quantity: qty, expected: selected.stockQty, note: null });
    setBusy(false);
    if (error) return toast(error, "error");
    toast("Unidades actualizadas");
    setSelected(null);
    router.refresh();
  }

  return (
    <>
      <div className="mt-4 flex gap-2">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
          <input className={cn(inputClass, "pl-11")} placeholder="Buscar productos" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <button type="button" onClick={() => setSortOpen(true)} className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-ink text-white" aria-label="Ordenar">
          <ArrowDownUp size={20} />
        </button>
      </div>
      <div className="mt-3">
        <Chips
          value={lowOnly ? "low" : "all"}
          onChange={(v) => push({ filtro: v === "low" ? "bajas" : null })}
          options={[
            { value: "all", label: "Todas" },
            { value: "low", label: "Unidades bajas", icon: <AlertCircle size={16} /> },
          ]}
        />
      </div>

      {products.length === 0 ? (
        <EmptyState
          title={q ? "Sin resultados" : lowOnly ? "Todo está bien surtido" : "Crea tu primer producto"}
          message={q ? "Prueba con otro nombre o código." : lowOnly ? "Ningún producto está en unidades bajas." : "Agrega lo que vendes: productos por unidad, por kilo o servicios."}
          action={!q && !lowOnly && canEdit ? <ButtonLink href="/inventario/nuevo" variant="brand">Crear producto</ButtonLink> : undefined}
        />
      ) : (
        <ul className="mt-4 grid gap-3 pb-24 md:grid-cols-2">
          {products.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => open(p)} className="flex w-full gap-3 rounded-2xl border border-line-strong/70 bg-white p-3 text-left transition hover:border-ink/30 hover:shadow-card">
                <ProductThumb imageId={p.imageId} name={p.name} size="lg" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-start gap-2">
                    <span className="min-w-0 flex-1 truncate text-[17px] font-medium">{p.name}</span>
                    {low(p) ? <AlertCircle size={18} className="mt-0.5 shrink-0 text-expense" /> : null}
                  </span>
                  <span className="mt-1.5 block">{stockBadge(p)}</span>
                  <span className="mt-2 block text-[18px] font-bold tnum">
                    {formatCOP(p.salePrice)}
                    {UNIT_LABEL[p.unit].decimals ? <span className="text-sm font-medium text-muted"> /{UNIT_LABEL[p.unit].short}</span> : null}
                  </span>
                </span>
              </button>
            </li>
          ))}
          {hasMore ? (
            <li className="flex flex-col items-center gap-1 py-2 md:col-span-2">
              <Button variant="outline" onClick={() => push({ limite: String(limit + 120) })}>
                Ver más productos
              </Button>
              <span className="text-xs text-subtle">
                Mostrando {products.length} de {matching}
              </span>
            </li>
          ) : null}
        </ul>
      )}

      {canEdit ? (
        <Link
          href="/inventario/nuevo"
          aria-label="Crear producto"
          className="fixed bottom-[88px] right-[max(1rem,calc(50vw-13rem))] z-30 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-ink shadow-float ring-4 ring-white transition hover:bg-brand-strong md:bottom-8 md:right-10"
        >
          <Plus size={28} strokeWidth={2.5} />
        </Link>
      ) : null}

      <Sheet open={sortOpen} onClose={() => setSortOpen(false)} title="Ordenar por">
        <ul className="grid gap-1">
          {SORTS.map((s) => (
            <li key={s.value}>
              <button
                type="button"
                onClick={() => (push({ orden: s.value === "name" ? null : s.value }), setSortOpen(false))}
                className={cn("flex w-full items-center justify-between rounded-xl px-4 py-3.5 text-left text-[16px] font-medium", sort === s.value ? "bg-brand-soft" : "hover:bg-surface")}
              >
                {s.label}
                {sort === s.value ? <Check size={20} /> : null}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <Sheet
        open={!!selected}
        onClose={() => setSelected(null)}
        footer={
          selected ? (
            <div className="grid gap-2">
              {selected.trackStock ? (
                <Button size="lg" disabled={busy || Math.round(qty * 1000) === Math.round(selected.stockQty * 1000)} onClick={updateUnits}>
                  {busy ? "Actualizando..." : "Actualizar unidades"}
                </Button>
              ) : null}
              {canEdit ? (
                <ButtonLink href={`/inventario/${selected.id}/editar`} variant="outline" size="lg">
                  Editar producto
                </ButtonLink>
              ) : null}
            </div>
          ) : null
        }
      >
        {selected ? (
          <div className="pt-1">
            <div className="flex items-start gap-4">
              <div className="min-w-0 flex-1">
                <h2 className="text-[22px] font-bold leading-tight">{selected.name}</h2>
                <p className="mt-1 text-[18px] text-ink-soft tnum">
                  {formatCOP(selected.salePrice)}
                  {UNIT_LABEL[selected.unit].decimals ? ` / ${UNIT_LABEL[selected.unit].short}` : ""}
                </p>
              </div>
              <ProductThumb imageId={selected.imageId} name={selected.name} />
            </div>
            {selected.description ? (
              <div className="mt-4 flex items-start justify-between gap-3">
                <p className="text-[16px] text-ink-soft">{selected.description}</p>
                <button type="button" onClick={() => (navigator.clipboard?.writeText(`${selected.name} — ${formatCOP(selected.salePrice)}\n${selected.description}`), toast("Copiado"))} className="rounded-lg p-1.5 hover:bg-surface" aria-label="Copiar descripción">
                  <Copy size={22} />
                </button>
              </div>
            ) : null}
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
              <div className="rounded-xl bg-surface p-2.5">
                <p className="text-muted">Costo</p>
                <p className="font-semibold tnum">{formatCOP(selected.costPrice)}</p>
              </div>
              <div className="rounded-xl bg-surface p-2.5">
                <p className="text-muted">Ganancia</p>
                <p className="font-semibold text-income tnum">{formatCOP(selected.salePrice - selected.costPrice)}</p>
              </div>
              <div className="rounded-xl bg-surface p-2.5">
                <p className="text-muted">Código</p>
                <p className="truncate font-semibold">{selected.sku ?? "—"}</p>
              </div>
            </div>
            {selected.trackStock ? (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-line-strong/70 p-4">
                <span className="text-[17px] font-semibold">Cantidad disponible</span>
                <Stepper value={qty} onChange={setQty} decimals={UNIT_LABEL[selected.unit].decimals} />
              </div>
            ) : null}
            <Link href={`/inventario/${selected.id}/historial`} className="mt-3 flex items-center gap-4 rounded-2xl bg-info-soft p-4 transition hover:brightness-[0.98]">
              <History size={26} className="text-ink" />
              <span className="flex-1">
                <span className="block text-[17px] font-semibold underline underline-offset-2">Ver historial</span>
                <span className="block text-[15px] text-ink-soft">Revisa todos los movimientos</span>
              </span>
              <ChevronRight size={22} />
            </Link>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}
