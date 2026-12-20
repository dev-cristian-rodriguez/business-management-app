"use client";

import type { PaymentMethod } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFmt } from "@/i18n/client";
import { send } from "@/lib/client-api";
import { useApp } from "../shell/app-provider";
import { Button, ErrorText, Field, inputClass } from "../ui/core";
import { MoneyInput } from "../ui/inputs";
import { Sheet } from "../ui/sheet";
import { MethodGrid } from "./method-grid";

/** "Record payment" (abono) for a whole contact (FIFO) or one specific debt. */
export function PaymentSheet({ open, onClose, kind, partyId, debtId, outstanding, label }: { open: boolean; onClose: () => void; kind: "RECEIVABLE" | "PAYABLE"; partyId: string; debtId?: string; outstanding: number; label?: string }) {
  const router = useRouter();
  const { today, toast } = useApp();
  const t = useTranslations("debts");
  const tc = useTranslations("common");
  const fmt = useFmt();
  const [amount, setAmount] = useState<number | null>(null);
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const remaining = outstanding - (amount ?? 0);

  async function submit() {
    setError(null);
    if (!amount) return setError(t("payment.errorAmount"));
    if (amount > outstanding) return setError(t("payment.errorTooMuch", { amount: fmt.cop(outstanding) }));
    setBusy(true);
    const { error } = await send("POST", "/api/debts/payments", { kind, partyId, debtId: debtId ?? null, amount, method, date, note: note || null, settle: amount === outstanding });
    setBusy(false);
    if (error) return setError(error);
    toast(amount === outstanding ? t("payment.settled") : t("payment.registered", { amount: fmt.cop(amount) }));
    setAmount(null);
    onClose();
    router.refresh();
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={t("payment.title")}
      subtitle={label}
      footer={
        <Button size="lg" className="w-full" disabled={busy || !amount} onClick={submit}>
          {busy ? tc("saving") : amount === outstanding ? t("payment.settle", { amount: fmt.cop(outstanding) }) : amount ? t("payment.submitAmount", { amount: fmt.cop(amount) }) : t("payment.title")}
        </Button>
      }
    >
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-surface p-4 text-sm">
          <div>
            <p className="text-muted">{t("payment.outstanding")}</p>
            <p className="text-lg font-bold tnum">{fmt.cop(outstanding)}</p>
          </div>
          <div className="text-right">
            <p className="text-muted">{t("payment.remaining")}</p>
            <p className={`text-lg font-bold tnum ${remaining <= 0 ? "text-income" : ""}`}>{fmt.cop(Math.max(0, remaining))}</p>
          </div>
        </div>
        <Field label={t("payment.amount")} required>
          <MoneyInput value={amount} onChange={setAmount} large autoFocus />
        </Field>
        <div className="flex flex-wrap gap-2">
          {[0.25, 0.5, 1].map((f) => (
            <button key={f} type="button" onClick={() => setAmount(Math.round(outstanding * f))} className="h-9 rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-surface">
              {f === 1 ? t("payment.fullAmount") : t("payment.percent", { pct: f * 100 })}
            </button>
          ))}
        </div>
        <Field label={t("payment.method")} required>
          <MethodGrid value={method} onChange={setMethod} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={tc("date")}>
            <input type="date" className={inputClass} value={date} max={today} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label={t("payment.note")}>
            <input className={inputClass} placeholder={tc("optional")} value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} />
          </Field>
        </div>
        <ErrorText>{error}</ErrorText>
      </div>
    </Sheet>
  );
}
