"use client";

import { CalendarClock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FREQUENCY_LABEL } from "@/lib/catalog";
import { send } from "@/lib/client-api";
import { formatCOP, formatDayMonthLong } from "@/lib/format";
import type { RecurringRow } from "@/server/queries";
import { useApp } from "./shell/app-provider";
import { Button, Card, SectionTitle } from "./ui/core";
import { CategoryIcon } from "./ui/icons";

/** Inicio: recurring expenses whose date arrived — confirm (books a PAID expense) or skip. */
export function DueRecurring({ items, canSkip }: { items: RecurringRow[]; canSkip: boolean }) {
  const router = useRouter();
  const { toast } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  if (!items.length) return null;

  async function act(r: RecurringRow, skip: boolean) {
    setBusy(r.id);
    const res = await send<{ number: number | null }>("POST", `/api/recurring/${r.id}/book`, { skip });
    setBusy(null);
    if (res.error) return toast(res.error, "error");
    toast(skip ? "Omitido hasta la próxima fecha" : `Gasto registrado (#${res.data?.number})`);
    router.refresh();
  }

  return (
    <>
      <SectionTitle>
        <span className="flex items-center gap-2">
          <CalendarClock size={18} className="text-warn" /> Gastos recurrentes por registrar
        </span>
      </SectionTitle>
      <Card className="divide-y divide-line overflow-hidden">
        {items.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-expense-soft text-expense">
              <CategoryIcon icon={r.category.icon} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{r.description}</p>
              <p className="text-xs text-muted">
                {formatDayMonthLong(r.nextDate)} · {FREQUENCY_LABEL[r.frequency]} · {formatCOP(r.amount)}
              </p>
            </div>
            <div className="flex gap-2">
              {canSkip ? (
                <Button size="sm" variant="ghost" disabled={busy === r.id} onClick={() => act(r, true)}>
                  Omitir
                </Button>
              ) : null}
              <Button size="sm" variant="expense" disabled={busy === r.id} onClick={() => act(r, false)}>
                Registrar
              </Button>
            </div>
          </div>
        ))}
      </Card>
    </>
  );
}
