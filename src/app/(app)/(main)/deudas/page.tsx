import { ChevronRight, Download, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { NewDebtButton } from "@/components/new-debt-button";
import { MainHeader } from "@/components/shell/main-header";
import { Card, CountBadge, cn } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/empty-state";
import { formatCOP, formatDate } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { getDebtSummary } from "@/server/queries";

export const metadata: Metadata = { title: "Deudas" };

export default async function DebtsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: raw } = await searchParams;
  const tab = raw === "pagar" ? "pagar" : "cobrar";
  const kind = tab === "cobrar" ? "RECEIVABLE" : "PAYABLE";
  const { business } = await requirePage();
  const { rows, total, activeParties, openDebts } = await getDebtSummary(business.id, kind);
  const noun = tab === "cobrar" ? (activeParties === 1 ? "Cliente" : "Clientes") : activeParties === 1 ? "Proveedor" : "Proveedores";

  const tabs = (
    <div role="tablist" className="grid grid-cols-2 bg-brand md:rounded-2xl md:border md:border-line md:bg-white md:p-1 md:shadow-card">
      {(
        [
          ["cobrar", "Por cobrar"],
          ["pagar", "Por pagar"],
        ] as const
      ).map(([t, label]) => (
        <Link
          key={t}
          role="tab"
          aria-selected={tab === t}
          href={`/deudas?tab=${t}`}
          replace
          scroll={false}
          className={cn("relative py-3.5 text-center text-[17px] font-semibold md:rounded-xl md:py-2.5", tab === t ? "text-ink md:bg-ink md:text-white" : "text-ink/60 hover:text-ink md:text-muted")}
        >
          {label}
          {tab === t ? <span className="absolute inset-x-6 bottom-0 h-[3px] rounded-full bg-ink md:hidden" /> : null}
        </Link>
      ))}
    </div>
  );

  return (
    <>
      <MainHeader title="Deudas">{tabs}</MainHeader>
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[28px] font-bold leading-tight tnum">{formatCOP(total)}</p>
              <p className="mt-1 text-[16px] text-ink-soft">
                {activeParties} {noun}
              </p>
            </div>
            <CountBadge n={openDebts} tone={tab === "cobrar" ? "income" : "expense"} />
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
            <a href={`/api/export/debts?kind=${tab}`} download className="flex items-center gap-2 text-[15px] font-medium underline underline-offset-4">
              <Download size={16} /> Reportes
            </a>
            <NewDebtButton kind={kind}>
              <Plus size={16} /> Nueva deuda
            </NewDebtButton>
          </div>
        </Card>

        <div className="mt-4 space-y-3">
          {rows.length === 0 ? (
            <Card>
              <EmptyState
                title={tab === "cobrar" ? "Nadie te debe dinero" : "No tienes cuentas por pagar"}
                message={tab === "cobrar" ? "Cuando vendas a crédito, tus clientes aparecerán aquí." : "Los gastos a crédito con proveedores aparecerán aquí."}
              />
            </Card>
          ) : (
            rows.map((r) => (
              <Link key={r.partyId} href={`/deudas/${tab}/${r.partyId}`} className="flex items-center gap-3 rounded-2xl border border-line bg-white px-5 py-4 shadow-card transition hover:border-ink/25">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[17px] font-bold">{r.name}</p>
                  <p className={cn("text-[17px] tnum", r.balance === 0 ? "text-subtle" : "text-ink-soft")}>{formatCOP(r.balance)}</p>
                  {r.lastMovement ? <p className="text-xs text-subtle">Último movimiento {formatDate(r.lastMovement)}</p> : null}
                </div>
                {r.openCount > 0 ? <CountBadge n={r.openCount} tone={tab === "cobrar" ? "income" : "expense"} /> : <span className="text-sm font-medium text-income">Al día</span>}
                <ChevronRight size={20} className="text-ink" />
              </Link>
            ))
          )}
        </div>
      </div>
    </>
  );
}
