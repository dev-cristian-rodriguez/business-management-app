"use client";

import { History, Pencil } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useFmt } from "@/i18n/client";
import { UNIT_DECIMALS } from "@/lib/catalog";
import type { InventorySort, ProductDTO } from "@/server/queries";
import { ProductThumb } from "../productThumb";
import { cn } from "../ui/core";
import { Table, Td, Th, THead } from "../ui/table";
import { marginPct, stockStatus, type StockStatus } from "./stock";
import { StatusPillStatic } from "./statusPill";

export { marginPct, stockStatus, type StockStatus };

export function StatusPill({ status }: { status: StockStatus }) {
  const t = useTranslations("inventory.status");
  return <StatusPillStatic status={status} label={t(status)} />;
}

/**
 * Desktop inventory table. Rows open the quick-view drawer (`onOpen`); edit and history are
 * row actions. Name, stock and price headers sort through the URL (`sortHref`).
 */
export function InventoryTable({
  products,
  sort,
  sortHref,
  onOpen,
  canEdit,
}: {
  products: ProductDTO[];
  sort: InventorySort;
  sortHref: (s: InventorySort) => string;
  onOpen: (p: ProductDTO) => void;
  canEdit: boolean;
}) {
  const t = useTranslations("inventory");
  const tc = useTranslations("catalog");
  const fmt = useFmt();
  return (
    <Table>
      <THead sticky>
        <Th sort={{ href: sortHref("name"), active: sort === "name", dir: "asc" }}>{t("table.product")}</Th>
        <Th>{t("table.sku")}</Th>
        <Th
          align="right"
          sort={{
            href: sortHref("stock"),
            active: sort === "stock",
            dir: "asc",
          }}
        >
          {t("table.stock")}
        </Th>
        <Th align="right">{t("table.cost")}</Th>
        <Th
          align="right"
          sort={{
            href: sortHref("price"),
            active: sort === "price",
            dir: "desc",
          }}
        >
          {t("table.price")}
        </Th>
        <Th align="right">{t("table.margin")}</Th>
        <Th>{t("table.status")}</Th>
        <Th align="right">
          <span className="sr-only">{t("table.actions")}</span>
        </Th>
      </THead>
      <tbody>
        {products.map((p) => {
          const status = stockStatus(p);
          const m = marginPct(p);
          const unit = UNIT_DECIMALS[p.unit] ? ` ${tc(`unitShort.${p.unit}`)}` : "";
          return (
            <tr key={p.id} onClick={() => onOpen(p)} className="group cursor-pointer border-b border-line/70 transition last:border-0 hover:bg-surface/70">
              <Td>
                <div className="flex min-w-0 items-center gap-3">
                  <ProductThumb imageId={p.imageId} icon={p.icon} name={p.name} category={p.category} size="sm" />
                  <div className="min-w-0">
                    {/* The real control for keyboards and screen readers; the row click is a mouse shortcut. */}
                    <button
                      type="button"
                      onClick={(e) => (e.stopPropagation(), onOpen(p))}
                      className="block max-w-[320px] truncate text-left font-semibold text-ink focus:outline-none focus-visible:underline"
                      aria-label={t("table.open", { name: p.name })}
                    >
                      {p.name}
                    </button>
                    <p className="max-w-[320px] truncate text-xs text-muted">{p.category || t("table.noCategory")}</p>
                  </div>
                </div>
              </Td>
              <Td className="whitespace-nowrap font-mono text-xs text-muted">{p.sku ?? "—"}</Td>
              <Td align="right" className={cn("whitespace-nowrap font-semibold tnum", status === "low" && "text-warn", status === "out" && "text-expense")}>
                {p.trackStock ? `${fmt.qty(p.stockQty)}${unit}` : "—"}
              </Td>
              <Td align="right" className="whitespace-nowrap text-muted tnum">
                {fmt.cop(p.costPrice)}
              </Td>
              <Td align="right" className="whitespace-nowrap font-semibold tnum">
                {fmt.cop(p.salePrice)}
              </Td>
              <Td align="right" className={cn("whitespace-nowrap tnum", m === null ? "text-subtle" : m < 0 ? "text-expense" : m < 15 ? "text-warn" : "text-income")}>
                {m === null ? "—" : `${m}%`}
              </Td>
              <Td>
                <StatusPill status={status} />
              </Td>
              <Td align="right">
                <div className="flex justify-end gap-1 opacity-60 transition group-hover:opacity-100 focus-within:opacity-100">
                  {canEdit ? (
                    <Link
                      href={`/inventory/${p.id}/edit`}
                      onClick={(e) => e.stopPropagation()}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-card hover:text-ink hover:shadow-card"
                      aria-label={t("table.edit", { name: p.name })}
                      title={t("detail.editProduct")}
                    >
                      <Pencil size={15} />
                    </Link>
                  ) : null}
                  <Link
                    href={`/inventory/${p.id}/history`}
                    onClick={(e) => e.stopPropagation()}
                    className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-card hover:text-ink hover:shadow-card"
                    aria-label={t("table.history", { name: p.name })}
                    title={t("detail.seeHistory")}
                  >
                    <History size={15} />
                  </Link>
                </div>
              </Td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );
}
