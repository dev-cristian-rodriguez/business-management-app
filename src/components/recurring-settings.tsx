"use client";

import type { PaymentMethod } from "@prisma/client";
import { CalendarClock, Pause, Play, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { FREQUENCY_LABEL, PAYMENT_METHOD_LABEL, PAYMENT_METHODS } from "@/lib/catalog";
import { formatCOP, formatDayMonthLong } from "@/lib/format";
import type { RecurringRow } from "@/server/queries";
import { PartyPicker } from "./forms/party-picker";
import { useSubmit } from "./settings";
import { useApp } from "./shell/app-provider";
import { Badge, Button, Card, cn, ErrorText, Field, inputClass } from "./ui/core";
import { EmptyState } from "./ui/empty-state";
import { CategoryIcon } from "./ui/icons";
import { MoneyInput } from "./ui/inputs";
import { Sheet } from "./ui/sheet";

type Freq = "WEEKLY" | "BIWEEKLY" | "MONTHLY";
type Cat = { id: string; name: string; icon: string; archived: boolean };

export function RecurringSettings({ items, categories, canEdit }: { items: RecurringRow[]; categories: Cat[]; canEdit: boolean }) {
  const { today } = useApp();
  const { busy, error, run } = useSubmit();
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState<RecurringRow | null>(null);
  const active = categories.filter((c) => !c.archived);
  const [f, setF] = useState({ description: "", amount: null as number | null, categoryId: "", supplierId: "", method: "TRANSFER" as PaymentMethod, frequency: "MONTHLY" as Freq, nextDate: today });

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run("POST", "/api/recurring", { ...f, supplierId: f.supplierId || null }, "Gasto recurrente creado");
    if (ok) {
      setOpen(false);
      setF((s) => ({ ...s, description: "", amount: null }));
    }
  }

  return (
    <>
      <div className="mb-3 rounded-2xl bg-info-soft p-4 text-sm text-info">
        Arriendo, nómina, servicios... Cuando llegue la fecha aparecerán en <b>Inicio</b> para que los confirmes con un toque. Nunca se registran solos.
      </div>
      {items.length ? (
        <Card className="divide-y divide-line overflow-hidden">
          {items.map((r) => (
            <div key={r.id} className={cn("flex items-center gap-3 px-4 py-3", !r.active && "opacity-55")}>
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-expense-soft text-expense">
                <CategoryIcon icon={r.category.icon} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{r.description}</p>
                <p className="text-xs text-muted">
                  {FREQUENCY_LABEL[r.frequency]} · {r.active ? `próximo ${formatDayMonthLong(r.nextDate)}` : "pausado"}
                  {r.supplier ? ` · ${r.supplier.name}` : ""}
                </p>
              </div>
              <span className="font-semibold tnum">{formatCOP(r.amount)}</span>
              {r.active && r.nextDate <= today ? <Badge tone="warn">Pendiente</Badge> : null}
              {canEdit ? (
                <>
                  <button onClick={() => run("PATCH", `/api/recurring/${r.id}`, { active: !r.active }, r.active ? "Pausado" : "Reactivado")} className="rounded-lg p-2 text-muted hover:bg-surface" aria-label={r.active ? "Pausar" : "Reactivar"} title={r.active ? "Pausar" : "Reactivar"}>
                    {r.active ? <Pause size={17} /> : <Play size={17} />}
                  </button>
                  <button onClick={() => setRemoving(r)} className="rounded-lg p-2 text-muted hover:bg-expense-soft hover:text-expense" aria-label="Eliminar">
                    <Trash2 size={17} />
                  </button>
                </>
              ) : null}
            </div>
          ))}
        </Card>
      ) : (
        <Card>
          <EmptyState compact title="Sin gastos recurrentes" message="Crea uno aquí o marca “Repetir” al registrar un gasto." />
        </Card>
      )}
      {canEdit ? (
        <Button className="mt-4" onClick={() => setOpen(true)}>
          <Plus size={18} /> Nuevo gasto recurrente
        </Button>
      ) : null}

      <Sheet open={open} onClose={() => setOpen(false)} title="Nuevo gasto recurrente">
        <form className="space-y-4" onSubmit={create}>
          <Field label="Concepto" required>
            <input className={inputClass} value={f.description} onChange={(e) => setF((s) => ({ ...s, description: e.target.value }))} maxLength={200} placeholder="Ej: Arriendo del local" required />
          </Field>
          <Field label="Valor" required>
            <MoneyInput value={f.amount} onChange={(amount) => setF((s) => ({ ...s, amount }))} />
          </Field>
          <Field label="Categoría" required>
            <select className={inputClass} value={f.categoryId} onChange={(e) => setF((s) => ({ ...s, categoryId: e.target.value }))} required>
              <option value="">Selecciona</option>
              {active.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Frecuencia">
              <select className={inputClass} value={f.frequency} onChange={(e) => setF((s) => ({ ...s, frequency: e.target.value as Freq }))}>
                {(Object.keys(FREQUENCY_LABEL) as Freq[]).map((k) => (
                  <option key={k} value={k}>
                    {FREQUENCY_LABEL[k]}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Próxima fecha">
              <input type="date" className={inputClass} value={f.nextDate} onChange={(e) => setF((s) => ({ ...s, nextDate: e.target.value }))} required />
            </Field>
          </div>
          <Field label="Método de pago">
            <select className={inputClass} value={f.method} onChange={(e) => setF((s) => ({ ...s, method: e.target.value as PaymentMethod }))}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {PAYMENT_METHOD_LABEL[m]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Proveedor">
            <PartyPicker kind="supplier" value={f.supplierId} onChange={(supplierId) => setF((s) => ({ ...s, supplierId }))} placeholder="Opcional" />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" size="lg" className="w-full" disabled={busy || !f.description.trim() || !f.amount || !f.categoryId}>
            <CalendarClock size={18} /> {busy ? "Guardando..." : "Guardar"}
          </Button>
        </form>
      </Sheet>
      <Sheet open={!!removing} onClose={() => setRemoving(null)} title={`¿Eliminar “${removing?.description}”?`}>
        <p className="text-[15px] text-muted">Los gastos ya registrados se conservan.</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setRemoving(null)}>
            Cancelar
          </Button>
          <Button variant="expense" size="lg" disabled={busy} onClick={async () => removing && (await run("DELETE", `/api/recurring/${removing.id}`, undefined, "Eliminado")) && setRemoving(null)}>
            Eliminar
          </Button>
        </div>
      </Sheet>
    </>
  );
}
