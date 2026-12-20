import { CalendarDays, ChevronDown, FileText, Package, ReceiptText, TrendingUp, UserRound, UsersRound, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductThumb } from "@/components/product-thumb";
import { RegisterAbonoButton, TransactionActions } from "@/components/transaction-actions";
import { Badge, Card, FlowHeader } from "@/components/ui/core";
import { can, PAYMENT_METHOD_SHORT, UNIT_LABEL } from "@/lib/catalog";
import { formatCOP, formatLongDateTime, formatQty } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { getExpenseCategories, getTransaction } from "@/server/queries";

export const metadata: Metadata = { title: "Detalle de la transacción" };

function Row({ icon: Icon, label, children }: { icon: typeof CalendarDays; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <Icon size={20} className="shrink-0 text-muted" />
      <span className="flex-1 text-[16px] text-ink-soft">{label}</span>
      <span className="text-right text-[16px] font-semibold">{children}</span>
    </div>
  );
}

export default async function TransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { business, role } = await requirePage();
  const t = await getTransaction(business.id, id);
  if (!t) notFound();

  const income = t.type === "INCOME";
  const party = t.client ?? t.supplier;
  const openDebt = t.debt && t.debt.status === "OPEN" ? t.debt : null;
  const back = openDebt || t.origin === "DEBT_PAYMENT" ? (party ? `/deudas/${t.client ? "cobrar" : "pagar"}/${party.id}` : "/deudas") : `/balance?tab=${income ? "ingresos" : "egresos"}`;
  const methods = t.status === "CREDIT" ? "Deuda" : t.payments.map((p) => `${PAYMENT_METHOD_SHORT[p.method]}${t.payments.length > 1 ? ` ${formatCOP(p.amount)}` : ""}`).join(" + ");

  return (
    <>
      <FlowHeader title={`Detalle ${t.origin === "DEBT_PAYMENT" ? "del abono" : income ? "de la venta" : "del gasto"}`} back={back} />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <Card className="px-5 pb-3 pt-5">
          <h2 className="text-xl font-bold">Resumen {t.origin === "DEBT_PAYMENT" ? "del abono" : income ? "de la venta" : "del gasto"}</h2>
          <p className="text-[15px] text-muted">Transacción #{t.number}</p>
          <div className="my-4 border-t border-line" />
          <p className="text-[14px] font-semibold text-muted">Concepto</p>
          <p className="mt-0.5 text-[18px] font-bold">{t.description}</p>
          <div className="my-4 border-t border-line" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[14px] font-semibold text-muted">{openDebt ? "Deuda" : "Total"}</p>
              <p className="text-[32px] font-bold leading-tight tnum">{formatCOP(openDebt ? openDebt.balance : t.amount)}</p>
              {openDebt && openDebt.balance !== t.amount ? <p className="text-sm text-muted">de {formatCOP(t.amount)} · abonado {formatCOP(t.amount - openDebt.balance)}</p> : null}
            </div>
            {t.status === "CREDIT" ? (
              <Badge tone={t.debt?.status === "PAID" ? "income" : "expense"} className="px-3 py-1 text-sm">
                {t.debt?.status === "PAID" ? "Saldada" : "A crédito"}
              </Badge>
            ) : (
              <Badge tone={income ? "income" : "expense"} className="px-3 py-1 text-sm">
                {income ? "Pagado" : "Pagada"}
              </Badge>
            )}
          </div>
          {t.discount > 0 ? (
            <p className="mt-1 text-sm text-muted">
              Subtotal {formatCOP(t.subtotal)} · descuento {formatCOP(t.discount)}
            </p>
          ) : null}
          <div className="my-4 border-t border-line" />
          <Row icon={CalendarDays} label="Fecha y hora">
            {formatLongDateTime(t.occurredAt)}
          </Row>
          {party ? (
            <Row icon={UserRound} label={t.client ? "Cliente" : "Proveedor"}>
              <Link href={`/${t.client ? "clientes" : "proveedores"}/${party.id}`} className="hover:underline">
                {party.name}
              </Link>
            </Row>
          ) : null}
          {t.category ? (
            <Row icon={FileText} label="Categoría">
              {t.category.name}
            </Row>
          ) : null}
          <Row icon={Wallet} label="Método de pago">
            {methods}
          </Row>
          <Row icon={UsersRound} label="Empleado">
            {t.createdBy?.name ?? "—"}
          </Row>
          {t.items.length ? (
            <Row icon={Package} label="Referencias totales">
              {t.items.length}
            </Row>
          ) : null}
          {t.profit !== null ? (
            <Row icon={TrendingUp} label="Ganancia">
              <span className={t.profit < 0 ? "text-expense" : "text-income"}>{formatCOP(t.profit)}</span>
            </Row>
          ) : null}
          {t.quote ? (
            <Row icon={ReceiptText} label="Cotización">
              <Link href={`/cotizaciones/${t.quote.id}`} className="hover:underline">
                #{t.quote.number}
              </Link>
            </Row>
          ) : null}
          {t.notes ? <p className="mt-2 rounded-xl bg-surface p-3 text-[15px] text-ink-soft">{t.notes}</p> : null}
        </Card>

        {openDebt && party ? (
          <div className="mt-4 print:hidden">
            <RegisterAbonoButton abono={{ kind: t.client ? "RECEIVABLE" : "PAYABLE", partyId: party.id, debtId: openDebt.id, balance: openDebt.balance }} label={`${party.name} · ${t.description}`} />
          </div>
        ) : null}

        {t.items.length ? (
          <details open className="group mt-4 rounded-2xl border border-line bg-white shadow-card">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-[17px] font-bold">
              Listado de productos <ChevronDown size={20} className="transition group-open:rotate-180" />
            </summary>
            <ul className="divide-y divide-line border-t border-line">
              {t.items.map((it) => (
                <li key={it.id} className="flex items-center gap-3 px-5 py-3">
                  <ProductThumb imageId={it.imageId} name={it.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{it.name}</p>
                    <p className="text-sm text-muted tnum">
                      {formatQty(it.quantity)} {UNIT_LABEL[it.unit].short} × {formatCOP(it.unitPrice)}
                    </p>
                  </div>
                  <span className="font-semibold tnum">{formatCOP(it.subtotal)}</span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}

        {t.debt && t.debt.payments.length ? (
          <Card className="mt-4 p-5">
            <p className="text-[17px] font-bold">Abonos</p>
            <ul className="mt-2 divide-y divide-line">
              {t.debt.payments.map((p) => (
                <li key={p.id} className="flex justify-between py-2.5 text-[15px]">
                  <span className="text-muted">
                    {formatLongDateTime(p.occurredAt)} · {PAYMENT_METHOD_SHORT[p.method]}
                  </span>
                  <span className="font-semibold text-income tnum">{formatCOP(p.amount)}</span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        {t.debtPayments.length ? (
          <Card className="mt-4 p-5">
            <p className="text-[17px] font-bold">Aplicado a</p>
            <ul className="mt-2 divide-y divide-line">
              {t.debtPayments.map((p) => (
                <li key={p.id} className="flex justify-between gap-3 py-2.5 text-[15px]">
                  {p.debt.transaction ? (
                    <Link href={`/transacciones/${p.debt.transaction.id}`} className="truncate hover:underline">
                      #{p.debt.transaction.number} · {p.debt.description}
                    </Link>
                  ) : (
                    <span className="truncate">{p.debt.description}</span>
                  )}
                  <span className="font-semibold tnum">{formatCOP(p.amount)}</span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <TransactionActions
          id={t.id}
          number={t.number}
          description={t.description}
          notes={t.notes}
          occurredAt={t.occurredAt.toISOString()}
          canManage={can.deleteTransactions(role)}
          backHref={back}
          abono={null}
          edit={{
            type: t.type,
            status: t.status,
            amount: t.amount,
            canEditAmount: t.items.length === 0 && t.origin !== "DEBT_PAYMENT" && t.payments.length <= 1,
            method: t.payments.length === 1 ? t.payments[0].method : null,
            canEditMethod: t.status === "PAID" && t.payments.length === 1,
            party: (t.type === "INCOME" ? t.client : t.supplier) ?? null,
            canEditParty: t.origin !== "DEBT_PAYMENT" && !(t.debt && t.debt.payments.length),
            partyRequired: !!t.debt,
            categoryId: t.categoryId,
            categories: t.type === "EXPENSE" && t.origin !== "DEBT_PAYMENT" && can.deleteTransactions(role) ? await getExpenseCategories(business.id) : [],
          }}
        />
      </div>
    </>
  );
}
