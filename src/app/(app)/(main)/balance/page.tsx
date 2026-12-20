import { ArrowDownLeft, ArrowUpRight, ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PeriodBar } from "@/components/period-bar";
import { MainHeader } from "@/components/shell/main-header";
import { QuickActions } from "@/components/shell/quick-actions";
import { TransactionList } from "@/components/transaction-list";
import { Card, cn } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/empty-state";
import { one } from "@/lib/dates";
import { formatCOP } from "@/lib/format";
import { resolvePeriod } from "@/lib/period";
import { requirePage } from "@/server/auth";
import { BALANCE_PAGE, getBalanceList, getBalanceTotals } from "@/server/queries";

export const metadata: Metadata = { title: "Balance" };

export default async function BalancePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { business } = await requirePage();
  const { period, anchor, from, to, today } = resolvePeriod(sp);
  const tab = one(sp.tab) === "egresos" ? "egresos" : "ingresos";
  const limit = Math.min(2000, Math.max(BALANCE_PAGE, Number(one(sp.limite)) || BALANCE_PAGE));
  const [data, page] = await Promise.all([getBalanceTotals(business.id, from, to), getBalanceList(business.id, from, to, tab === "ingresos" ? "INCOME" : "EXPENSE", limit)]);
  const list = page.items;
  const keep: Record<string, string> = period === "rango" ? { periodo: "rango", desde: from, hasta: to } : { periodo: period, fecha: anchor };
  const qs = (p: Record<string, string>) => new URLSearchParams({ ...keep, tab, ...p }).toString();

  return (
    <>
      <MainHeader title="Balance">
        <PeriodBar basePath="/balance" period={period} anchor={anchor} from={from} to={to} today={today} extra={{ tab }} />
      </MainHeader>

      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <Card className="px-5 py-1">
          <div className="flex items-center justify-between border-b border-line py-4">
            <span className="text-[17px] text-ink-soft">Balance</span>
            <span className={cn("text-[22px] font-bold tnum", data.balance < 0 ? "text-expense" : "text-income")}>{formatCOP(data.balance)}</span>
          </div>
          <div className="grid grid-cols-2 divide-x divide-line border-b border-line py-4">
            <div className="pr-4">
              <p className="flex items-center gap-2 text-[15px] text-ink-soft">
                <ArrowUpRight size={18} className="text-income" /> Ingresos
              </p>
              <p className="mt-1.5 text-[20px] font-bold tnum">{formatCOP(data.totalIncome)}</p>
            </div>
            <div className="pl-5">
              <p className="flex items-center gap-2 text-[15px] text-ink-soft">
                <ArrowDownLeft size={18} className="text-expense" /> Egresos
              </p>
              <p className="mt-1.5 text-[20px] font-bold tnum">{formatCOP(-data.totalExpense)}</p>
            </div>
          </div>
          <div className="flex items-center justify-between py-4 text-[16px]">
            <a href={`/api/export/balance?from=${from}&to=${to}`} download className="font-medium underline underline-offset-4 hover:text-ink-soft">
              Descargar Reportes
            </a>
            <Link href={`/balance/resumen?${qs({})}`} className="flex items-center gap-1 font-medium text-info underline underline-offset-4">
              Ver Balance <ChevronRight size={18} />
            </Link>
          </div>
        </Card>

        <div role="tablist" className="-mx-4 mt-4 grid grid-cols-2 border-b border-line md:mx-0">
          {(["ingresos", "egresos"] as const).map((t) => (
            <Link
              key={t}
              role="tab"
              aria-selected={tab === t}
              href={`/balance?${qs({ tab: t })}`}
              replace
              scroll={false}
              className={cn("relative py-3.5 text-center text-[17px] font-semibold capitalize transition", tab === t ? "text-ink" : "text-subtle hover:text-muted")}
            >
              {t}
              {tab === t ? <span className="absolute inset-x-4 -bottom-px h-[3px] rounded-full bg-ink" /> : null}
            </Link>
          ))}
        </div>

        <div className="-mx-4 md:mx-0 md:mt-3 md:overflow-hidden md:rounded-2xl md:border md:border-line md:bg-white">
          {list.length ? (
            <>
              <TransactionList items={list} />
              {page.hasMore ? (
                <div className="flex flex-col items-center gap-1 border-t border-line bg-white py-4">
                  <Link href={`/balance?${qs({ limite: String(limit + 100) })}`} scroll={false} replace className="rounded-xl border border-line-strong px-5 py-2.5 text-sm font-semibold transition hover:bg-surface">
                    Ver más movimientos
                  </Link>
                  <span className="text-xs text-subtle">
                    Mostrando {list.length} de {page.count}
                  </span>
                </div>
              ) : null}
            </>
          ) : (
            <EmptyState
              title={tab === "ingresos" ? "No tienes ingresos en este periodo" : "No tienes egresos en este periodo"}
              message={tab === "ingresos" ? "Registra una venta con el botón “Nueva venta”." : "Registra un gasto con el botón “Nuevo gasto”."}
            />
          )}
        </div>

        <QuickActions date={period === "dia" ? anchor : undefined} />
      </div>
    </>
  );
}
