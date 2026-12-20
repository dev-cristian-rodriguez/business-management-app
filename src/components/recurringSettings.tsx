"use client";

import type { PaymentMethod } from "@prisma/client";
import { CalendarClock, Pause, Play, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFmt } from "@/i18n/client";
import { FREQUENCIES, PAYMENT_METHODS } from "@/lib/catalog";
import type { RecurringRow } from "@/server/queries";
import { PartyPicker } from "./forms/partyPicker";
import { useSubmit } from "./settings/useSubmit";
import { useApp } from "./shell/appProvider";
import { Badge, Button, Card, cn, ErrorText, Field, inputClass } from "./ui/core";
import { EmptyState } from "./ui/emptyState";
import { CategoryIcon } from "./ui/icons";
import { MoneyInput } from "./ui/inputs";
import { Sheet } from "./ui/sheet";

type Freq = "WEEKLY" | "BIWEEKLY" | "MONTHLY";
type Cat = { id: string; name: string; icon: string; archived: boolean };

export function RecurringSettings({ items, categories, canEdit }: { items: RecurringRow[]; categories: Cat[]; canEdit: boolean }) {
  const { today } = useApp();
  const { busy, error, run } = useSubmit();
  const t = useTranslations("settings.recurring");
  const tc = useTranslations("catalog");
  const tCommon = useTranslations("common");
  const fmt = useFmt();
  const [open, setOpen] = useState(false);
  const [removing, setRemoving] = useState<RecurringRow | null>(null);
  const active = categories.filter((c) => !c.archived);
  const [f, setF] = useState({ description: "", amount: null as number | null, categoryId: "", supplierId: "", method: "TRANSFER" as PaymentMethod, frequency: "MONTHLY" as Freq, nextDate: today });

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const ok = await run("POST", "/api/recurring", { ...f, supplierId: f.supplierId || null }, t("created"));
    if (ok) {
      setOpen(false);
      setF((s) => ({ ...s, description: "", amount: null }));
    }
  }

  return (
    <>
      <div className="mb-3 rounded-2xl bg-info-soft p-4 text-sm text-info">
        {t.rich("intro", { b: (c) => <b>{c}</b> })}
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
                  {tc(`frequency.${r.frequency}`)} · {r.active ? t("next", { date: fmt.dayMonthLong(r.nextDate) }) : t("paused")}
                  {r.supplier ? ` · ${r.supplier.name}` : ""}
                </p>
              </div>
              <span className="font-semibold tnum">{fmt.cop(r.amount)}</span>
              {r.active && r.nextDate <= today ? <Badge tone="warn">{t("pending")}</Badge> : null}
              {canEdit ? (
                <>
                  <button onClick={() => run("PATCH", `/api/recurring/${r.id}`, { active: !r.active }, r.active ? t("pausedToast") : t("resumedToast"))} className="rounded-lg p-2 text-muted hover:bg-surface" aria-label={r.active ? t("pause") : t("resume")} title={r.active ? t("pause") : t("resume")}>
                    {r.active ? <Pause size={17} /> : <Play size={17} />}
                  </button>
                  <button onClick={() => setRemoving(r)} className="rounded-lg p-2 text-muted hover:bg-expense-soft hover:text-expense" aria-label={tCommon("delete")}>
                    <Trash2 size={17} />
                  </button>
                </>
              ) : null}
            </div>
          ))}
        </Card>
      ) : (
        <Card>
          <EmptyState compact title={t("emptyTitle")} message={t("emptyBody")} />
        </Card>
      )}
      {canEdit ? (
        <Button className="mt-4" onClick={() => setOpen(true)}>
          <Plus size={18} /> {t("new")}
        </Button>
      ) : null}

      <Sheet open={open} onClose={() => setOpen(false)} title={t("new")}>
        <form className="space-y-4" onSubmit={create}>
          <Field label={t("concept")} required>
            <input className={inputClass} value={f.description} onChange={(e) => setF((s) => ({ ...s, description: e.target.value }))} maxLength={200} placeholder={t("conceptPlaceholder")} required />
          </Field>
          <Field label={tCommon("amount")} required>
            <MoneyInput value={f.amount} onChange={(amount) => setF((s) => ({ ...s, amount }))} />
          </Field>
          <Field label={t("category")} required>
            <select className={inputClass} value={f.categoryId} onChange={(e) => setF((s) => ({ ...s, categoryId: e.target.value }))} required>
              <option value="">{t("select")}</option>
              {active.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t("frequency")}>
              <select className={inputClass} value={f.frequency} onChange={(e) => setF((s) => ({ ...s, frequency: e.target.value as Freq }))}>
                {FREQUENCIES.map((k) => (
                  <option key={k} value={k}>
                    {tc(`frequency.${k}`)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("nextDate")}>
              <input type="date" className={inputClass} value={f.nextDate} onChange={(e) => setF((s) => ({ ...s, nextDate: e.target.value }))} required />
            </Field>
          </div>
          <Field label={t("method")}>
            <select className={inputClass} value={f.method} onChange={(e) => setF((s) => ({ ...s, method: e.target.value as PaymentMethod }))}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {tc(`method.${m}`)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("supplier")}>
            <PartyPicker kind="supplier" value={f.supplierId} onChange={(supplierId) => setF((s) => ({ ...s, supplierId }))} placeholder={tCommon("optional")} />
          </Field>
          <ErrorText>{error}</ErrorText>
          <Button type="submit" size="lg" className="w-full" disabled={busy || !f.description.trim() || !f.amount || !f.categoryId}>
            <CalendarClock size={18} /> {busy ? tCommon("saving") : tCommon("save")}
          </Button>
        </form>
      </Sheet>
      <Sheet open={!!removing} onClose={() => setRemoving(null)} title={t("deleteTitle", { name: removing?.description ?? "" })}>
        <p className="text-[15px] text-muted">{t("deleteBody")}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setRemoving(null)}>
            {tCommon("cancel")}
          </Button>
          <Button variant="expense" size="lg" disabled={busy} onClick={async () => removing && (await run("DELETE", `/api/recurring/${removing.id}`, undefined, t("deleted"))) && setRemoving(null)}>
            {tCommon("delete")}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
