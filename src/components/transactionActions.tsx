"use client";

import { Pencil, Printer, ReceiptText, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { send } from "@/lib/clientApi";
import { keyOf, timeOf } from "@/lib/dates";
import type { PaymentMethod } from "@prisma/client";
import { MethodGrid } from "./forms/methodGrid";
import { PartyPicker } from "./forms/partyPicker";
import { PaymentSheet } from "./forms/paymentSheet";
import { MoneyInput } from "./ui/inputs";
import { useApp } from "./shell/appProvider";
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
  payment?: { kind: "RECEIVABLE" | "PAYABLE"; partyId: string; debtId: string; balance: number } | null;
  edit?: {
    type: "INCOME" | "EXPENSE";
    status: "PAID" | "CREDIT";
    amount: number;
    canEditAmount: boolean;
    method: PaymentMethod | null;
    canEditMethod: boolean;
    party: { id: string; name: string; phone: string | null } | null;
    canEditParty: boolean;
    partyRequired: boolean;
    categoryId: string | null;
    categories: { id: string; name: string }[];
  };
};

export function RegisterPaymentButton({ payment, label }: { payment: NonNullable<Props["payment"]>; label: string }) {
  const t = useTranslations("debts");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="lg" className="w-full" onClick={() => setOpen(true)}>
        {t("payment.title")}
      </Button>
      <PaymentSheet open={open} onClose={() => setOpen(false)} kind={payment.kind} partyId={payment.partyId} debtId={payment.debtId} outstanding={payment.balance} label={label} />
    </>
  );
}

export function TransactionActions(p: Props) {
  const router = useRouter();
  const t = useTranslations("transactions");
  const tc = useTranslations("common");
  const { toast } = useApp();
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const [desc, setDesc] = useState(p.description);
  const [notes, setNotes] = useState(p.notes ?? "");
  const [date, setDate] = useState(keyOf(new Date(p.occurredAt)));
  const [time, setTime] = useState(timeOf(new Date(p.occurredAt)));
  const e = p.edit;
  const [amount, setAmount] = useState<number | null>(e?.amount ?? null);
  const [method, setMethod] = useState<PaymentMethod | null>(e?.method ?? null);
  const [partyId, setPartyId] = useState(e?.party?.id ?? "");
  const [categoryId, setCategoryId] = useState(e?.categoryId ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    setError(null);
    const body: Record<string, unknown> = { description: desc, notes: notes || null, date, time };
    if (e?.canEditAmount && amount && amount !== e.amount) body.amount = amount;
    if (e?.canEditMethod && method && method !== e.method) body.method = method;
    if (e?.canEditParty && partyId !== (e.party?.id ?? "")) body[e.type === "INCOME" ? "clientId" : "supplierId"] = partyId || null;
    if (e?.categories.length && categoryId && categoryId !== e.categoryId) body.categoryId = categoryId;
    const { error } = await send("PATCH", `/api/transactions/${p.id}`, body);
    setBusy(false);
    if (error) return setError(error);
    toast(t("actions.saved"));
    setMode(null);
    router.refresh();
  }
  async function remove() {
    setBusy(true);
    setError(null);
    const { error } = await send("DELETE", `/api/transactions/${p.id}`);
    setBusy(false);
    if (error) return setError(error);
    toast(t("actions.deleted", { number: String(p.number) }));
    router.push(p.backHref);
    router.refresh();
  }

  const items = [
    { id: "print", label: tc("print"), icon: Printer, onClick: () => window.print() },
    { id: "receipt", label: t("actions.receipt"), icon: ReceiptText, href: `/transactions/${p.id}/receipt` },
    ...(p.canManage
      ? [
          { id: "edit", label: tc("edit"), icon: Pencil, onClick: () => setMode("edit") },
          { id: "delete", label: tc("delete"), icon: Trash2, onClick: () => setMode("delete"), danger: true },
        ]
      : []),
  ];

  return (
    <>
      <div className="sticky bottom-0 z-20 -mx-4 mt-6 md:col-start-2 md:mt-4 rounded-t-3xl border-t border-line bg-card px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-4 shadow-[0_-6px_24px_-12px_rgb(22_33_46/0.18)] md:static md:mx-0 md:rounded-2xl md:border md:shadow-card print:hidden">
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
              <Link key={it.id} href={it.href} className={cls}>
                {inner}
              </Link>
            ) : (
              <button key={it.id} type="button" onClick={"onClick" in it ? it.onClick : undefined} className={cls}>
                {inner}
              </button>
            );
          })}
        </div>
      </div>

      <Sheet
        open={mode === "edit"}
        onClose={() => setMode(null)}
        title={t("actions.editTitle")}
        footer={
          <Button size="lg" className="w-full" disabled={busy || !desc.trim()} onClick={save}>
            {busy ? tc("saving") : tc("saveChanges")}
          </Button>
        }
      >
        <div className="space-y-4">
          <Field label={t("actions.concept")} required>
            <input className={inputClass} value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={200} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label={tc("date")}>
              <input type="date" className={inputClass} value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label={tc("time")}>
              <input type="time" className={inputClass} value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
          </div>
          {e?.canEditAmount ? (
            <Field label={tc("amount")} hint={e.status === "CREDIT" ? t("actions.amountHint") : undefined}>
              <MoneyInput value={amount} onChange={setAmount} />
            </Field>
          ) : null}
          {e?.canEditMethod && method ? (
            <Field label={t("actions.method")}>
              <MethodGrid value={method} onChange={setMethod} />
            </Field>
          ) : null}
          {e?.canEditParty ? (
            <Field label={t(e.type === "INCOME" ? "actions.client" : "actions.supplier")} required={e.partyRequired}>
              <PartyPicker kind={e.type === "INCOME" ? "client" : "supplier"} initial={e.party} value={partyId} onChange={setPartyId} placeholder={e.partyRequired ? undefined : t("actions.unassigned")} />
            </Field>
          ) : null}
          {e?.categories.length ? (
            <Field label={t("actions.category")}>
              <select className={inputClass} value={categoryId} onChange={(ev) => setCategoryId(ev.target.value)}>
                {e.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <Field label={tc("notes")}>
            <textarea className={cn(inputClass, "h-24 py-3")} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
          </Field>
          {e && !e.canEditAmount ? <p className="text-xs text-muted">{t("actions.amountLocked")}</p> : null}
          <ErrorText>{error}</ErrorText>
        </div>
      </Sheet>

      <Sheet open={mode === "delete"} onClose={() => setMode(null)} title={t("actions.deleteTitle", { number: String(p.number) })}>
        <p className="text-[15px] text-muted">{t("actions.deleteBody")}</p>
        <div className="mt-4">
          <ErrorText>{error}</ErrorText>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" onClick={() => setMode(null)}>
            {tc("cancel")}
          </Button>
          <Button variant="expense" size="lg" disabled={busy} onClick={remove}>
            {busy ? tc("deleting") : tc("delete")}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
