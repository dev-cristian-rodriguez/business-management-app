"use client";

import { AlertCircle, ArrowDownUp, Check, ChevronRight, Copy, History, Plus, Search } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useFmt } from "@/i18n/client";
import { UNIT_DECIMALS } from "@/lib/catalog";
import { send } from "@/lib/clientApi";
import type { Fmt } from "@/lib/format";
import type { InventorySort, ProductDTO } from "@/server/queries";
import { ProductThumb } from "./productThumb";
import { useApp } from "./shell/appProvider";
import { Badge, Button, ButtonLink, cn, inputClass } from "./ui/core";
import { EmptyState } from "./ui/emptyState";
import { Chips, Stepper } from "./ui/inputs";
import { Sheet } from "./ui/sheet";
import { TableCard } from "./ui/table";
import { InventoryTable, marginPct, StatusPill, stockStatus } from "./inventory/inventoryTable";

const SORTS: InventorySort[] = ["name", "stock", "price", "recent"];
const low = (p: ProductDTO) => p.trackStock && p.stockQty <= p.lowStockThreshold;

type T = ReturnType<typeof useTranslations>;

function stockBadge(p: ProductDTO, t: T, tc: T, fmt: Fmt) {
  if (!p.trackStock) return <Badge tone="info">{t("badge.service")}</Badge>;
  const qty = fmt.qty(p.stockQty);
  const text = p.stockQty <= 0 ? t("badge.soldOut") : UNIT_DECIMALS[p.unit] ? t("qtyUnit", { qty, unit: tc(`unitShort.${p.unit}`) }) : t("badge.available", { count: p.stockQty, qty });
  return (
    <Badge tone={low(p) ? "expense" : "income"} className="text-[13px]">
      {text}
    </Badge>
  );
}

export function InventoryView({
  products,
  hasMore,
  matching,
  limit,
  lowOnly,
  sort,
  q,
  canEdit,
}: {
  products: ProductDTO[];
  hasMore: boolean;
  matching: number;
  limit: number;
  lowOnly: boolean;
  sort: InventorySort;
  q: string;
  canEdit: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { toast } = useApp();
  const t = useTranslations("inventory");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const [query, setQuery] = useState(q);
  const [sortOpen, setSortOpen] = useState(false);
  const [selected, setSelected] = useState<ProductDTO | null>(null);
  const [qty, setQty] = useState(0);
  const [busy, setBusy] = useState(false);

  const push = (patch: Record<string, string | null>) => {
    router.replace(hrefWith(patch), { scroll: false });
  };
  function hrefWith(patch: Record<string, string | null>) {
    const p = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v) p.set(k, v);
      else p.delete(k);
    }
    return `${pathname}${p.size ? `?${p}` : ""}`;
  }
  // Debounced search: typing schedules one URL update; each keystroke replaces the pending one.
  const searchTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(searchTimer.current), []);
  function onQuery(value: string) {
    setQuery(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => {
      if (value !== q) push({ q: value || null, limit: null });
    }, 250);
  }

  function open(p: ProductDTO) {
    setSelected(p);
    setQty(p.stockQty);
  }
  async function updateUnits() {
    if (!selected) return;
    setBusy(true);
    const { error } = await send("POST", `/api/products/${selected.id}/stock`, {
      quantity: qty,
      expected: selected.stockQty,
      note: null,
    });
    setBusy(false);
    if (error) return toast(error, "error");
    toast(t("detail.unitsUpdated"));
    setSelected(null);
    router.refresh();
  }

  return (
    <>
      {/* Mobile: search + sort button, chips below. Desktop: one toolbar row (headers sort). */}
      <div className="mt-4 flex flex-wrap gap-2 md:mt-6 md:flex-nowrap md:items-center md:gap-3">
        <div className="relative flex-1 md:max-w-md">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle md:left-3.5 md:size-4" />
          <input type="search" className={cn(inputClass, "pl-11 md:pl-10 md:text-sm")} placeholder={t("list.searchPlaceholder")} value={query} onChange={(e) => onQuery(e.target.value)} />
        </div>
        <button
          type="button"
          onClick={() => setSortOpen(true)}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-inverse text-white md:hidden"
          aria-label={t("list.sortAria")}
        >
          <ArrowDownUp size={20} />
        </button>
        <div className="hidden md:block">
          <Chips
            value={lowOnly ? "low" : "all"}
            onChange={(v) => push({ filter: v === "low" ? "low" : null })}
            options={[
              { value: "all", label: t("list.filterAll") },
              {
                value: "low",
                label: t("list.filterLow"),
                icon: <AlertCircle size={16} />,
              },
            ]}
          />
        </div>
        <button
          type="button"
          onClick={() => setSortOpen(true)}
          className="ml-auto hidden h-12 items-center gap-2 rounded-xl border border-line bg-card px-3 text-sm font-medium text-muted shadow-card transition hover:text-ink md:flex"
        >
          <ArrowDownUp size={15} /> {t(`list.sort.${sort}`)}
        </button>
      </div>
      <div className="mt-3 md:hidden">
        <Chips
          value={lowOnly ? "low" : "all"}
          onChange={(v) => push({ filter: v === "low" ? "low" : null })}
          options={[
            { value: "all", label: t("list.filterAll") },
            {
              value: "low",
              label: t("list.filterLow"),
              icon: <AlertCircle size={16} />,
            },
          ]}
        />
      </div>

      {products.length === 0 ? (
        <EmptyState
          title={q ? t("list.empty.noResultsTitle") : lowOnly ? t("list.empty.allStockedTitle") : t("list.empty.firstTitle")}
          message={q ? t("list.empty.noResultsBody") : lowOnly ? t("list.empty.allStockedBody") : t("list.empty.firstBody")}
          action={
            !q && !lowOnly && canEdit ? (
              <ButtonLink href="/inventory/new" variant="brand">
                {t("list.createProduct")}
              </ButtonLink>
            ) : undefined
          }
        />
      ) : (
        <>
          <ul className="mt-4 grid gap-3 pb-24 md:hidden">
            {products.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => open(p)}
                  className="flex w-full gap-3 rounded-2xl border border-line-strong/70 bg-card p-3 text-left transition hover:border-ink/30 hover:shadow-card"
                >
                  <ProductThumb imageId={p.imageId} icon={p.icon} name={p.name} size="lg" />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start gap-2">
                      <span className="min-w-0 flex-1 truncate text-[17px] font-medium">{p.name}</span>
                      {low(p) ? <AlertCircle size={18} className="mt-0.5 shrink-0 text-expense" /> : null}
                    </span>
                    <span className="mt-1.5 block">{stockBadge(p, t, tc, fmt)}</span>
                    <span className="mt-2 block text-[18px] font-bold tnum">
                      {fmt.cop(p.salePrice)}
                      {UNIT_DECIMALS[p.unit] ? <span className="text-sm font-medium text-muted"> /{tc(`unitShort.${p.unit}`)}</span> : null}
                    </span>
                  </span>
                </button>
              </li>
            ))}
            {hasMore ? (
              <li className="flex flex-col items-center gap-1 py-2">
                <Button variant="outline" onClick={() => push({ limit: String(limit + 120) })}>
                  {t("list.seeMore")}
                </Button>
                <span className="text-xs text-subtle">
                  {t("list.showing", {
                    shown: fmt.group(products.length),
                    total: fmt.group(matching),
                  })}
                </span>
              </li>
            ) : null}
          </ul>
          <TableCard
            className="mt-4 hidden md:block"
            footer={
              <div className="flex items-center justify-between gap-3">
                <span className="text-muted">
                  {t("list.showing", {
                    shown: fmt.group(products.length),
                    total: fmt.group(matching),
                  })}
                </span>
                {hasMore ? (
                  <Button variant="outline" size="sm" onClick={() => push({ limit: String(limit + 120) })}>
                    {t("list.seeMore")}
                  </Button>
                ) : null}
              </div>
            }
          >
            <InventoryTable products={products} sort={sort} sortHref={(s) => hrefWith({ sort: s === "name" ? null : s, limit: null })} onOpen={open} canEdit={canEdit} />
          </TableCard>
        </>
      )}

      {canEdit ? (
        <Link
          href="/inventory/new"
          aria-label={t("list.createProduct")}
          className="fixed bottom-[88px] right-[max(1rem,calc(50vw-13rem))] z-30 flex h-14 w-14 items-center justify-center rounded-full bg-brand text-ink shadow-float ring-4 ring-card transition hover:bg-brand-strong md:hidden"
        >
          <Plus size={28} strokeWidth={2.5} />
        </Link>
      ) : null}

      <Sheet open={sortOpen} onClose={() => setSortOpen(false)} title={t("list.sortTitle")}>
        <ul className="grid gap-1">
          {SORTS.map((s) => (
            <li key={s}>
              <button
                type="button"
                onClick={() => (push({ sort: s === "name" ? null : s }), setSortOpen(false))}
                className={cn("flex w-full items-center justify-between rounded-xl px-4 py-3.5 text-left text-[16px] font-medium", sort === s ? "bg-brand-soft" : "hover:bg-surface")}
              >
                {t(`list.sort.${s}`)}
                {sort === s ? <Check size={20} /> : null}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <Sheet
        open={!!selected}
        onClose={() => setSelected(null)}
        side="right"
        footer={
          selected ? (
            <div className="grid gap-2">
              {selected.trackStock ? (
                <Button size="lg" disabled={busy || Math.round(qty * 1000) === Math.round(selected.stockQty * 1000)} onClick={updateUnits}>
                  {busy ? t("detail.updating") : t("detail.updateUnits")}
                </Button>
              ) : null}
              {canEdit ? (
                <ButtonLink href={`/inventory/${selected.id}/edit`} variant="outline" size="lg">
                  {t("detail.editProduct")}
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
                  {fmt.cop(selected.salePrice)}
                  {UNIT_DECIMALS[selected.unit] ? ` / ${tc(`unitShort.${selected.unit}`)}` : ""}
                </p>
              </div>
              <ProductThumb imageId={selected.imageId} icon={selected.icon} name={selected.name} category={selected.category} />
            </div>
            <div className="mt-3 hidden md:block">
              <StatusPill status={stockStatus(selected)} />
            </div>
            {selected.description ? (
              <div className="mt-4 flex items-start justify-between gap-3">
                <p className="text-[16px] text-ink-soft">{selected.description}</p>
                <button
                  type="button"
                  onClick={() => (navigator.clipboard?.writeText(`${selected.name} — ${fmt.cop(selected.salePrice)}\n${selected.description}`), toast(t("detail.copied")))}
                  className="rounded-lg p-1.5 hover:bg-surface"
                  aria-label={t("detail.copyDescription")}
                >
                  <Copy size={22} />
                </button>
              </div>
            ) : null}
            <div className="mt-4 grid grid-cols-3 gap-2 text-center text-sm">
              <div className="rounded-xl bg-surface p-2.5">
                <p className="text-muted">{t("detail.cost")}</p>
                <p className="font-semibold tnum">{fmt.cop(selected.costPrice)}</p>
              </div>
              <div className="rounded-xl bg-surface p-2.5">
                <p className="text-muted">{t("detail.profit")}</p>
                <p className="font-semibold text-income tnum">{fmt.cop(selected.salePrice - selected.costPrice)}</p>
              </div>
              <div className="rounded-xl bg-surface p-2.5">
                <p className="text-muted">{t("detail.code")}</p>
                <p className="truncate font-semibold">{selected.sku ?? "—"}</p>
              </div>
            </div>
            {/* Desktop drawer: the rest of the product sheet at a glance. */}
            <dl className="mt-4 hidden divide-y divide-line rounded-2xl border border-line text-sm md:block">
              {[
                [t("detail.category"), selected.category || t("table.noCategory")],
                [t("detail.unit"), tc(`unit.${selected.unit}`)],
                [t("detail.margin"), marginPct(selected) === null ? "—" : `${marginPct(selected)}%`],
                ...(selected.trackStock
                  ? [
                      [t("detail.lowAlert"), fmt.qty(selected.lowStockThreshold)],
                      [t("detail.stockValue"), fmt.cop(Math.round(Math.max(0, selected.stockQty) * selected.costPrice))],
                    ]
                  : []),
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted">{k}</dt>
                  <dd className="truncate font-medium tnum">{v}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-2 hidden text-xs text-subtle md:block">{t("detail.updated", { date: fmt.date(selected.updatedAt) })}</p>
            {selected.trackStock ? (
              <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-line-strong/70 p-4">
                <span className="text-[17px] font-semibold">{t("detail.availableQty")}</span>
                <Stepper value={qty} onChange={setQty} decimals={UNIT_DECIMALS[selected.unit]} label={tCommon("quantity")} />
              </div>
            ) : null}
            <Link href={`/inventory/${selected.id}/history`} className="mt-3 flex items-center gap-4 rounded-2xl bg-info-soft p-4 transition hover:brightness-[0.98]">
              <History size={26} className="text-ink" />
              <span className="flex-1">
                <span className="block text-[17px] font-semibold underline underline-offset-2">{t("detail.seeHistory")}</span>
                <span className="block text-[15px] text-ink-soft">{t("detail.seeHistoryHint")}</span>
              </span>
              <ChevronRight size={22} />
            </Link>
          </div>
        ) : null}
      </Sheet>
    </>
  );
}
