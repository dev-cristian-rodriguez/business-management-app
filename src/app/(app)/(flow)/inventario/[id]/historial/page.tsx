import { ArrowDownRight, ArrowUpRight, SlidersHorizontal } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductThumb } from "@/components/product-thumb";
import { Card, cn, FlowHeader } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/empty-state";
import { getFmt } from "@/i18n/server";
import { requirePage } from "@/server/auth";
import { getProductHistory } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("inventory");
  return { title: t("meta.history") };
}

export default async function ProductHistoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { business } = await requirePage();
  const data = await getProductHistory(business.id, id);
  if (!data) notFound();
  const { product: p, movements } = data;
  const [t, tc, fmt] = await Promise.all([getTranslations("inventory"), getTranslations("catalog"), getFmt()]);
  const unitShort = tc(`unitShort.${p.unit}`);
  return (
    <>
      <FlowHeader title={t("history.title")} back="/inventario" />
      <div className="px-4 pb-8 pt-4 md:px-0">
        <Card className="flex items-center gap-4 p-4">
          <ProductThumb imageId={p.imageId} name={p.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-lg font-bold">{p.name}</p>
            <p className="text-muted tnum">{fmt.cop(p.salePrice)}</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted">{t("history.available")}</p>
            <p className="text-2xl font-bold tnum">{p.trackStock ? fmt.qty(p.stockQty) : "—"}</p>
          </div>
        </Card>
        <Card className="mt-4 overflow-hidden">
          {movements.length === 0 ? <EmptyState compact title={t("history.emptyTitle")} message={t("history.emptyBody")} /> : null}
          <ul className="divide-y divide-line">
            {movements.map((m) => {
              const up = m.quantity > 0;
              const Icon = m.type === "ADJUSTMENT" ? SlidersHorizontal : up ? ArrowUpRight : ArrowDownRight;
              const row = (
                <>
                  <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", up ? "bg-income-soft text-income" : "bg-expense-soft text-expense")}>
                    <Icon size={18} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      {tc(`movement.${m.type}`)}
                      {m.transaction ? <span className="font-normal text-muted"> · #{m.transaction.number}</span> : null}
                    </p>
                    <p className="truncate text-sm text-muted">
                      {fmt.longDateTime(m.createdAt)}
                      {m.user ? ` · ${m.user.name}` : ""}
                      {m.note ? ` · ${m.note}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={cn("font-bold tnum", up ? "text-income" : "text-expense")}>
                      {up ? "+" : ""}
                      {t("qtyUnit", { qty: fmt.qty(m.quantity), unit: unitShort })}
                    </p>
                    <p className="text-xs text-muted tnum">{t("history.remaining", { qty: fmt.qty(m.stockAfter) })}</p>
                  </div>
                </>
              );
              return (
                <li key={m.id}>
                  {m.transaction ? (
                    <Link href={`/transacciones/${m.transaction.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface/70">
                      {row}
                    </Link>
                  ) : (
                    <div className="flex items-center gap-3 px-4 py-3">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </>
  );
}
