import type { PaymentMethod } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { CashClosingForm } from "@/components/cash-closing-form";
import { MainHeader } from "@/components/shell/main-header";
import { Card, cn, SectionTitle } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/empty-state";
import { MethodIcon } from "@/components/ui/icons";
import { PAYMENT_METHOD_LABEL, PAYMENT_METHODS } from "@/lib/catalog";
import { addDays, isDateKey, todayKey } from "@/lib/dates";
import { formatCOP, formatDate, formatDayMonthLong, formatTime } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { getCashDay } from "@/server/queries";

export const metadata: Metadata = { title: "Cierre de caja" };

export default async function CashPage({ searchParams }: { searchParams: Promise<{ fecha?: string }> }) {
  const { fecha } = await searchParams;
  const today = todayKey();
  const date = isDateKey(fecha) && fecha <= today ? fecha : today;
  const { business } = await requirePage();
  const d = await getCashDay(business.id, date);
  const methods = PAYMENT_METHODS.filter((m) => (d.income[m] ?? 0) || (d.expense[m] ?? 0));

  return (
    <>
      <MainHeader title="Cierre de caja" />
      <div className="px-4 pt-4 md:px-0">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Link href={`/caja?fecha=${addDays(date, -1)}`} replace className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold hover:bg-surface">
            ← Anterior
          </Link>
          <p className="text-center font-semibold capitalize">{date === today ? "Hoy" : formatDayMonthLong(date)}</p>
          <Link href={date < today ? `/caja?fecha=${addDays(date, 1)}` : "#"} replace aria-disabled={date >= today} className={cn("rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold hover:bg-surface", date >= today && "pointer-events-none opacity-40")}>
            Siguiente →
          </Link>
        </div>

        <Card className="divide-y divide-line overflow-hidden">
          {methods.length ? (
            methods.map((m: PaymentMethod) => (
              <div key={m} className="flex items-center gap-3 px-4 py-3">
                <MethodIcon method={m} size={24} />
                <span className="flex-1 font-medium">{PAYMENT_METHOD_LABEL[m]}</span>
                <span className="text-sm tnum text-income">+{formatCOP(d.income[m] ?? 0)}</span>
                <span className="w-28 text-right text-sm tnum text-expense">−{formatCOP(d.expense[m] ?? 0)}</span>
              </div>
            ))
          ) : (
            <EmptyState compact title="Sin movimientos pagados este día" message="Las ventas y gastos pagados aparecen aquí por método de pago." />
          )}
        </Card>

        <SectionTitle>Cuadre del efectivo</SectionTitle>
        <CashClosingForm key={date} date={date} cashIn={d.cashIn} cashOut={d.cashOut} suggestedOpening={d.suggestedOpening} />

        <SectionTitle>Cierres recientes</SectionTitle>
        <Card className="mb-8 divide-y divide-line overflow-hidden">
          {d.recent.length ? (
            d.recent.map((c) => (
              <div key={c.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{formatDate(c.date)}</p>
                  <p className="text-xs text-muted">
                    {formatTime(c.createdAt)}
                    {c.user ? ` · ${c.user.name}` : ""}
                    {c.note ? ` · ${c.note}` : ""}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold tnum">{formatCOP(c.countedCash)}</p>
                  <p className={cn("text-xs font-semibold", c.difference === 0 ? "text-income" : "text-warn")}>{c.difference === 0 ? "Cuadró" : c.difference > 0 ? `Sobró ${formatCOP(c.difference)}` : `Faltó ${formatCOP(-c.difference)}`}</p>
                </div>
              </div>
            ))
          ) : (
            <EmptyState compact title="Aún no hay cierres" message="Cuenta el efectivo al final del día y guarda el cierre." />
          )}
        </Card>
      </div>
    </>
  );
}
