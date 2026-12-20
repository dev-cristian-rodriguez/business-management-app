"use client";

import { CheckCircle2, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/client-api";
import { formatCOP } from "@/lib/format";
import { useApp } from "./shell/app-provider";
import { Button, Card, cn, ErrorText, Field, inputClass } from "./ui/core";
import { MoneyInput } from "./ui/inputs";

/** Count the drawer: expected = opening + cash in − cash out; shows the difference live. */
export function CashClosingForm({ date, cashIn, cashOut, suggestedOpening }: { date: string; cashIn: number; cashOut: number; suggestedOpening: number }) {
  const router = useRouter();
  const { toast } = useApp();
  const [opening, setOpening] = useState<number | null>(suggestedOpening);
  const [counted, setCounted] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const expected = (opening ?? 0) + cashIn - cashOut;
  const diff = counted === null ? null : counted - expected;

  async function save() {
    if (counted === null) return setError("Ingresa el efectivo contado");
    setBusy(true);
    setError(null);
    const r = await send("POST", "/api/cash-closings", { date, openingCash: opening ?? 0, countedCash: counted, note: note || null });
    setBusy(false);
    if (r.error) return setError(r.error);
    toast("Cierre de caja guardado");
    setCounted(null);
    setNote("");
    router.refresh();
  }

  return (
    <Card className="space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Base inicial" hint="Efectivo con el que abriste la caja.">
          <MoneyInput value={opening} onChange={setOpening} />
        </Field>
        <Field label="Efectivo contado" required>
          <MoneyInput value={counted} onChange={setCounted} autoFocus />
        </Field>
      </div>
      <div className="rounded-2xl bg-surface p-4 text-[15px]">
        <div className="flex justify-between">
          <span className="text-muted">Base inicial</span>
          <span className="tnum">{formatCOP(opening ?? 0)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">+ Efectivo recibido</span>
          <span className="tnum text-income">{formatCOP(cashIn)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">− Efectivo pagado</span>
          <span className="tnum text-expense">{formatCOP(cashOut)}</span>
        </div>
        <div className="mt-2 flex justify-between border-t border-line pt-2 font-bold">
          <span>Debería haber</span>
          <span className="tnum">{formatCOP(expected)}</span>
        </div>
      </div>
      {diff !== null ? (
        <div className={cn("flex items-center gap-2 rounded-2xl p-4 font-semibold", diff === 0 ? "bg-income-soft text-income" : "bg-warn-soft text-warn")}>
          {diff === 0 ? <CheckCircle2 size={20} /> : <TriangleAlert size={20} />}
          {diff === 0 ? "La caja cuadra" : diff > 0 ? `Sobran ${formatCOP(diff)}` : `Faltan ${formatCOP(-diff)}`}
        </div>
      ) : null}
      <Field label="Nota">
        <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Opcional: explica la diferencia" />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button size="lg" className="w-full" disabled={busy || counted === null} onClick={save}>
        {busy ? "Guardando..." : "Guardar cierre"}
      </Button>
    </Card>
  );
}
