"use client";

import { MessageCircle, MessageSquareText, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { formatCOP, formatDate } from "@/lib/format";
import type { ListTx } from "@/server/queries";
import { PaymentSheet } from "./forms/payment-sheet";
import { NewDebtButton } from "./new-debt-button";
import { TransactionList } from "./transaction-list";
import { Button, Card, CountBadge, cn, StickyFooter } from "./ui/core";
import { EmptyState } from "./ui/empty-state";
import { Banknote } from "lucide-react";

type DebtItem = { id: string; description: string; balance: number; originalAmount: number; status: "OPEN" | "PAID"; occurredAt: string; transactionId: string | null };

export function DebtDetail({
  kind,
  party,
  debts,
  abonos,
  balance,
  openCount,
  businessName,
}: {
  kind: "RECEIVABLE" | "PAYABLE";
  party: { id: string; name: string; phone: string | null };
  debts: DebtItem[];
  abonos: ListTx[];
  balance: number;
  openCount: number;
  businessName: string;
}) {
  const [tab, setTab] = useState<"deudas" | "abonos">("deudas");
  const [pay, setPay] = useState(false);
  const phone = party.phone?.replace(/\D/g, "");
  const intl = phone ? (phone.length === 10 ? `57${phone}` : phone) : "";
  const msg =
    kind === "RECEIVABLE"
      ? `Hola ${party.name}, te saluda ${businessName}. Te recordamos que tienes un saldo pendiente de ${formatCOP(balance)}. ¡Muchas gracias!`
      : `Hola ${party.name}, te escribe ${businessName}. Queremos coordinar el pago del saldo pendiente de ${formatCOP(balance)}.`;

  return (
    <>
      <div role="tablist" className="sticky top-16 z-20 grid grid-cols-2 border-b border-line bg-surface md:static md:mt-2">
        {(["deudas", "abonos"] as const).map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)} className={cn("relative py-3.5 text-[17px] font-semibold capitalize", tab === t ? "text-ink" : "text-subtle")}>
            {t}
            {tab === t ? <span className="absolute inset-x-4 -bottom-px h-[3px] rounded-full bg-ink" /> : null}
          </button>
        ))}
      </div>

      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        {tab === "deudas" ? (
          <>
            <Card className="flex items-center justify-between px-5 py-5">
              <p className="text-[28px] font-bold tnum">{formatCOP(balance)}</p>
              <CountBadge n={openCount} tone="expense" />
            </Card>
            {balance > 0 ? (
              <div className="mt-5 flex items-start justify-between gap-4">
                <p className="pt-2 text-[17px] font-semibold">Enviar recordatorio</p>
                <div className="flex gap-5">
                  {[
                    { label: "Whatsapp", icon: MessageCircle, href: `https://wa.me/${intl}?text=${encodeURIComponent(msg)}` },
                    { label: "SMS", icon: MessageSquareText, href: `sms:${phone ?? ""}?body=${encodeURIComponent(msg)}` },
                  ].map((a) => (
                    <a key={a.label} href={a.href} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-1.5 text-[15px] font-semibold">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-ink transition hover:bg-white">
                        <a.icon size={24} />
                      </span>
                      {a.label}
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
            {!phone && balance > 0 ? <p className="mt-2 text-xs text-muted">Agrega un celular al contacto para enviar recordatorios directos.</p> : null}

            <ul className="mt-5 divide-y divide-line/70 md:rounded-2xl md:border md:border-line md:bg-white">
              {debts.map((d) => {
                const inner = (
                  <>
                    <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", d.status === "OPEN" ? "bg-income-soft text-income" : "bg-surface text-subtle")}>
                      <Banknote size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-semibold">{d.description}</p>
                      <p className="text-[14px] text-muted">
                        <span className="font-semibold text-ink-soft">{d.status === "OPEN" ? "Deuda" : "Saldada"}</span> · {formatDate(d.occurredAt)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={cn("text-[16px] font-bold tnum", d.status === "PAID" && "text-subtle line-through decoration-1")}>{formatCOP(d.status === "OPEN" ? d.balance : d.originalAmount)}</p>
                      {d.status === "OPEN" && d.balance !== d.originalAmount ? <p className="text-xs text-muted tnum">de {formatCOP(d.originalAmount)}</p> : null}
                    </div>
                  </>
                );
                return (
                  <li key={d.id}>
                    {d.transactionId ? (
                      <Link href={`/transacciones/${d.transactionId}`} className="flex items-center gap-3 py-3.5 transition hover:bg-white md:px-4">
                        {inner}
                      </Link>
                    ) : (
                      <div className="flex items-center gap-3 py-3.5 md:px-4">{inner}</div>
                    )}
                  </li>
                );
              })}
            </ul>
            {debts.length === 0 ? <EmptyState compact title="Sin deudas registradas" /> : null}
          </>
        ) : abonos.length ? (
          <div className="-mx-4 md:mx-0 md:overflow-hidden md:rounded-2xl md:border md:border-line md:bg-white">
            <TransactionList items={abonos} party={false} />
          </div>
        ) : (
          <EmptyState title="Aún no hay abonos" message="Los pagos que registres aparecerán aquí." />
        )}

        <StickyFooter>
          <div className="flex gap-2">
            <NewDebtButton kind={kind} partyId={party.id} variant="outline" size="lg" className="w-14 shrink-0 px-0">
              <Plus size={22} />
            </NewDebtButton>
            <Button size="lg" className="flex-1" disabled={balance <= 0} onClick={() => setPay(true)}>
              Registrar abono
            </Button>
          </div>
        </StickyFooter>
      </div>
      <PaymentSheet open={pay} onClose={() => setPay(false)} kind={kind} partyId={party.id} outstanding={balance} label={party.name} />
    </>
  );
}
