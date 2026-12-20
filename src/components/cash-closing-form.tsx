"use client";

import { CheckCircle2, TriangleAlert } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFmt } from "@/i18n/client";
import { send } from "@/lib/client-api";
import { useApp } from "./shell/app-provider";
import { Button, Card, cn, ErrorText, Field, inputClass } from "./ui/core";
import { MoneyInput } from "./ui/inputs";

/** Count the drawer: expected = opening + cash in − cash out; shows the difference live. */
export function CashClosingForm({ date, cashIn, cashOut, suggestedOpening }: { date: string; cashIn: number; cashOut: number; suggestedOpening: number }) {
  const router = useRouter();
  const { toast } = useApp();
  const t = useTranslations("cash");
  const tc = useTranslations("common");
  const fmt = useFmt();
  const [opening, setOpening] = useState<number | null>(suggestedOpening);
  const [counted, setCounted] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const expected = (opening ?? 0) + cashIn - cashOut;
  const diff = counted === null ? null : counted - expected;

  async function save() {
    if (counted === null) return setError(t("form.errorCounted"));
    setBusy(true);
    setError(null);
    const r = await send("POST", "/api/cash-closings", { date, openingCash: opening ?? 0, countedCash: counted, note: note || null });
    setBusy(false);
    if (r.error) return setError(r.error);
    toast(t("form.saved"));
    setCounted(null);
    setNote("");
    router.refresh();
  }

  return (
    <Card className="space-y-4 p-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("form.opening")} hint={t("form.openingHint")}>
          <MoneyInput value={opening} onChange={setOpening} />
        </Field>
        <Field label={t("form.counted")} required>
          <MoneyInput value={counted} onChange={setCounted} autoFocus />
        </Field>
      </div>
      <div className="rounded-2xl bg-surface p-4 text-[15px]">
        <div className="flex justify-between">
          <span className="text-muted">{t("form.opening")}</span>
          <span className="tnum">{fmt.cop(opening ?? 0)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">{t("form.received")}</span>
          <span className="tnum text-income">{fmt.cop(cashIn)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted">{t("form.paid")}</span>
          <span className="tnum text-expense">{fmt.cop(cashOut)}</span>
        </div>
        <div className="mt-2 flex justify-between border-t border-line pt-2 font-bold">
          <span>{t("form.expected")}</span>
          <span className="tnum">{fmt.cop(expected)}</span>
        </div>
      </div>
      {diff !== null ? (
        <div className={cn("flex items-center gap-2 rounded-2xl p-4 font-semibold", diff === 0 ? "bg-income-soft text-income" : "bg-warn-soft text-warn")}>
          {diff === 0 ? <CheckCircle2 size={20} /> : <TriangleAlert size={20} />}
          {diff === 0 ? t("form.matches") : diff > 0 ? t("form.over", { amount: fmt.cop(diff) }) : t("form.short", { amount: fmt.cop(-diff) })}
        </div>
      ) : null}
      <Field label={t("form.note")}>
        <input className={inputClass} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder={t("form.notePlaceholder")} />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button size="lg" className="w-full" disabled={busy || counted === null} onClick={save}>
        {busy ? tc("saving") : t("form.save")}
      </Button>
    </Card>
  );
}
