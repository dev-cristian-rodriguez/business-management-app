"use client";

import type { PaymentMethod } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/client-api";
import { formatCOP } from "@/lib/format";
import { useApp } from "../shell/app-provider";
import { Button, ErrorText, Field, inputClass } from "../ui/core";
import { MoneyInput } from "../ui/inputs";
import { Sheet } from "../ui/sheet";
import { MethodGrid } from "./method-grid";

/** "Registrar abono" for a whole contact (FIFO) or one specific debt. */
export function PaymentSheet({ open, onClose, kind, partyId, debtId, outstanding, label }: { open: boolean; onClose: () => void; kind: "RECEIVABLE" | "PAYABLE"; partyId: string; debtId?: string; outstanding: number; label?: string }) {
  const router = useRouter();
  const { today, toast } = useApp();
  const [amount, setAmount] = useState<number | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const remaining = outstanding - (amount ?? 0);

  async function submit() {
    setError(null);
    if (!amount) return setError("Ingresa el valor del abono");
    if (amount > outstanding) return setError(`El abono no puede superar ${formatCOP(outstanding)}`);
    setBusy(true);
    const { error } = await send("POST", "/api/debts/payments", { kind, partyId, debtId: debtId ?? null, amount, method, date, note: note || null, settle: amount === outstanding });
    setBusy(false);
    if (error) return setError(error);
    toast(amount === outstanding ? "Deuda saldada" : `Abono de ${formatCOP(amount)} registrado`);
    setAmount(null);
    onClose();
    router.refresh();
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Registrar abono"
      subtitle={label}
      footer={
        <Button size="lg" className="w-full" disabled={busy || !amount} onClick={submit}>
          {busy ? "Guardando..." : amount === outstanding ? `Saldar ${formatCOP(outstanding)}` : `Registrar abono ${amount ? formatCOP(amount) : ""}`}
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface p-4 text-sm">
          <div>
            <p className="text-muted">Deuda pendiente</p>
            <p className="text-lg font-bold tnum">{formatCOP(outstanding)}</p>
          </div>
          <div className="text-right">
            <p className="text-muted">Quedará</p>
            <p className={`text-lg font-bold tnum ${remaining <= 0 ? "text-income" : ""}`}>{formatCOP(Math.max(0, remaining))}</p>
          </div>
        </div>
        <Field label="Valor del abono" required>
          <MoneyInput value={amount} onChange={setAmount} large autoFocus />
        </Field>
        <div className="flex flex-wrap gap-2">
          {[0.25, 0.5, 1].map((f) => (
            <button key={f} type="button" onClick={() => setAmount(Math.round(outstanding * f))} className="h-9 rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-surface">
              {f === 1 ? "Valor total" : `${f * 100}%`}
            </button>
          ))}
        </div>
        <Field label="Método de pago" required>
          <MethodGrid value={method} onChange={setMethod} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fecha">
            <input type="date" className={inputClass} value={date} max={today} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Nota">
            <input className={inputClass} placeholder="Opcional" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
          </Field>
        </div>
        <ErrorText>{error}</ErrorText>
      </div>
    </Sheet>
  );
}
