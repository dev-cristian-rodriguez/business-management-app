"use client";

import { Pencil, Printer, ReceiptText, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/client-api";
import { keyOf, timeOf } from "@/lib/dates";
import { PaymentSheet } from "./forms/payment-sheet";
import { useApp } from "./shell/app-provider";
import { Button, cn, ErrorText, Field, inputClass } from "./ui/core";
import { Sheet } from "./ui/sheet";

type Props = {
  id: string;
  number: number;
  description: string;
  notes: string | null;
  occurredAt: string;
  canManage: boolean;
  backHref: string;
  abono?: { kind: "RECEIVABLE" | "PAYABLE"; partyId: string; debtId: string; balance: number } | null;
};

export function RegisterAbonoButton({ abono, label }: { abono: NonNullable<Props["abono"]>; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="lg" className="w-full" onClick={() => setOpen(true)}>
        Registrar abono
      </Button>
      <PaymentSheet open={open} onClose={() => setOpen(false)} kind={abono.kind} partyId={abono.partyId} debtId={abono.debtId} outstanding={abono.balance} label={label} />
    </>
  );
}

export function TransactionActions(p: Props) {
  const router = useRouter();
  const { toast } = useApp();
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const [desc, setDesc] = useState(p.description);
  const [notes, setNotes] = useState(p.notes ?? "");
  const [date, setDate] = useState(keyOf(new Date(p.occurredAt)));
  const [time, setTime] = useState(timeOf(new Date(p.occurredAt)));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError(null);
    const { error } = await send("PATCH", `/api/transactions/${p.id}`, { description: desc, notes: notes || null, date, time });
    setBusy(false);
    if (error) return setError(error);
    toast("Cambios guardados");
    setMode(null);
    router.refresh();
  }
  async function remove() {
    setBusy(true);
    setError(null);
    const { error } = await send("DELETE", `/api/transactions/${p.id}`);
    setBusy(false);
    if (error) return setError(error);
    toast(`Transacción #${p.number} eliminada`);
    router.push(p.backHref);
    router.refresh();
  }

  const items = [
    { label: "Imprimir", icon: Printer, onClick: () => window.print() },
    { label: "Comprobante", icon: ReceiptText, href: `/transacciones/${p.id}/comprobante` },
    ...(p.canManage
      ? [
          { label: "Editar", icon: Pencil, onClick: () => setMode("edit") },
          { label: "Eliminar", icon: Trash2, onClick: () => setMode("delete"), danger: true },
        ]
      : []),
  ];

  return (
    <>
      <div className="sticky bottom-0 z-20 -mx-4 mt-6 rounded-t-3xl border-t border-line bg-white px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4 shadow-[0_-6px_24px_-12px_rgb(22_33_46/0.18)] md:static md:mx-0 md:rounded-2xl md:border md:shadow-card print:hidden">
        <div className={cn("grid gap-2", items.length === 4 ? "grid-cols-4" : "grid-cols-2")}>
          {items.map((it) => {
            const inner = (
              <>
                <span className={cn("flex h-14 w-14 items-center justify-center rounded-full border-2", it.danger ? "border-expense/60 bg-expense-soft text-expense" : "border-ink text-ink")}>
                  <it.icon size={22} />
                </span>
                <span className={cn("text-[13.5px] font-semibold", it.danger && "text-expense")}>{it.label}</span>
              </>
            );
            const cls = "flex flex-col items-center gap-1.5 rounded-xl py-1 transition hover:bg-surface";
            return "href" in it && it.href ? (
              <Link key={it.label} href={it.href} className={cls}>
                {inner}
              </Link>
            ) : (
              <button key={it.label} type="button" onClick={"onClick" in it ? it.onClick : undefined} className={cls}>
                {inner}
              </button>
            );
          })}
        </div>
      </div>

      <Sheet
        open={mode === "edit"}
        onClose={() => setMode(null)}
        title="Editar transacción"
        footer={
          <Button size="lg" className="w-full" disabled={busy || !desc.trim()} onClick={save}>
            {busy ? "Guardando..." : "Guardar cambios"}
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label="Concepto" required>
            <input className={inputClass} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={200} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fecha">
              <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Hora">
              <input type="time" className={inputClass} value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
          </div>
          <Field label="Notas">
            <textarea className={cn(inputClass, "h-24 py-3")} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
          </Field>
          <p className="text-xs text-muted">Para cambiar productos, valores o métodos de pago, elimina la transacción y créala de nuevo.</p>
          <ErrorText>{error}</ErrorText>
        </div>
      </Sheet>

      <Sheet open={mode === "delete"} onClose={() => setMode(null)} title={`¿Eliminar la transacción #${p.number}?`}>
        <p className="text-[15px] text-muted">Se revertirán sus efectos: las unidades vuelven al inventario, los abonos se restan de la deuda y el balance se actualiza. Esta acción no se puede deshacer.</p>
        <div className="mt-4">
          <ErrorText>{error}</ErrorText>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setMode(null)}>
            Cancelar
          </Button>
          <Button variant="expense" size="lg" disabled={busy} onClick={remove}>
            {busy ? "Eliminando..." : "Eliminar"}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
