"use client";

import { CalendarClock } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFmt } from "@/i18n/client";
import { send } from "@/lib/clientApi";
import type { RecurringRow } from "@/server/queries";
import { useApp } from "./shell/appProvider";
import { Button, Card, SectionTitle } from "./ui/core";
import { CategoryIcon } from "./ui/icons";

/**
 * Home: recurring expenses whose date arrived — confirm (books a PAID expense) or skip.
 * `section` (mobile): section title + list. `card` (desktop side column): self-contained panel.
 */
export function DueRecurring({ items, canSkip, variant = "section" }: { items: RecurringRow[]; canSkip: boolean; variant?: "section" | "card" }) {
  const router = useRouter();
  const { toast } = useApp();
  const t = useTranslations("home");
  const tc = useTranslations("catalog");
  const fmt = useFmt();
  const [busy, setBusy] = useState<string | null>(null);
  if (!items.length) return null;

  async function act(r: RecurringRow, skip: boolean) {
    setBusy(r.id);
    const res = await send<{ number: number | null }>("POST", `/api/recurring/${r.id}/book`, { skip, date: r.nextDate });
    setBusy(null);
    if (res.error) return toast(res.error, "error");
    toast(skip ? t("dueRecurring.skipped") : t("dueRecurring.booked", { number: String(res.data?.number ?? "") }));
    router.refresh();
  }

  if (variant === "card")
    return (
      <section className="rounded-2xl border border-line bg-card shadow-card">
        <h2 className="flex items-center gap-2 px-5 pb-2 pt-4 text-[15px] font-semibold">
          <CalendarClock size={17} className="text-warn" /> {t("dueRecurring.title")}
        </h2>
        <ul className="divide-y divide-line px-5 pb-2">
          {items.map((r) => (
            <li key={r.id} className="py-3">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-expense-soft text-expense">
                  <CategoryIcon icon={r.category.icon} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{r.description}</p>
                  <p className="text-xs text-muted">
                    {fmt.dayMonthLong(r.nextDate)} · {tc(`frequency.${r.frequency}`)}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-semibold tnum">{fmt.cop(r.amount)}</span>
              </div>
              <div className="mt-2 flex justify-end gap-2">
                {canSkip ? (
                  <Button size="sm" variant="ghost" disabled={busy === r.id} onClick={() => act(r, true)}>
                    {t("dueRecurring.skip")}
                  </Button>
                ) : null}
                <Button size="sm" variant="expense" disabled={busy === r.id} onClick={() => act(r, false)}>
                  {t("dueRecurring.book")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    );

  return (
    <>
      <SectionTitle>
        <span className="flex items-center gap-2">
          <CalendarClock size={18} className="text-warn" /> {t("dueRecurring.title")}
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
                {fmt.dayMonthLong(r.nextDate)} · {tc(`frequency.${r.frequency}`)} · {fmt.cop(r.amount)}
              </p>
            </div>
            <div className="flex gap-2">
              {canSkip ? (
                <Button size="sm" variant="ghost" disabled={busy === r.id} onClick={() => act(r, true)}>
                  {t("dueRecurring.skip")}
                </Button>
              ) : null}
              <Button size="sm" variant="expense" disabled={busy === r.id} onClick={() => act(r, false)}>
                {t("dueRecurring.book")}
              </Button>
            </div>
          </div>
        ))}
      </Card>
    </>
  );
}
