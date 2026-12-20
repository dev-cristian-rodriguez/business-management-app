"use client";

import { Banknote, CalendarClock, MessageCircle, MessageSquareText, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFmt } from "@/i18n/client";
import { send } from "@/lib/clientApi";
import { intlPhone, isOverdue } from "@/lib/debts";
import type { ListTx } from "@/server/queries";
import { PaymentSheet } from "./forms/paymentSheet";
import { NewDebtButton } from "./newDebtButton";
import { useApp } from "./shell/appProvider";
import { TransactionList } from "./transactionList";
import { Badge, Button, Card, CountBadge, cn, ErrorText, Field, inputClass, StickyFooter } from "./ui/core";
import { EmptyState } from "./ui/emptyState";
import { Sheet } from "./ui/sheet";

type DebtItem = { id: string; description: string; balance: number; originalAmount: number; status: "OPEN" | "PAID"; occurredAt: string; dueDate: string | null; transactionId: string | null };

/** Small sheet to set, change or clear a debt's due date (PATCH /api/debts/[id]). */
function DueDateSheet({ debt, today, onClose }: { debt: DebtItem | null; today: string; onClose: () => void }) {
  const t = useTranslations("debts");
  const tc = useTranslations("common");
  const router = useRouter();
  const { toast } = useApp();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [shownFor, setShownFor] = useState<string | null>(null);
  // Reset the input whenever the sheet opens for another debt.
  if (debt && debt.id !== shownFor) {
    setShownFor(debt.id);
    setValue(debt.dueDate ?? "");
    setError(null);
  }

  async function save(dueDate: string | null) {
    if (!debt) return;
    setBusy(true);
    setError(null);
    const res = await send("PATCH", `/api/debts/${debt.id}`, { dueDate });
    setBusy(false);
    if (res.error) return setError(res.error);
    toast(dueDate ? t("dueDate.saved") : t("dueDate.cleared"));
    onClose();
    router.refresh();
  }

  return (
    <Sheet
      open={!!debt}
      onClose={onClose}
      title={t("dueDate.title")}
      subtitle={debt?.description}
      footer={
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="lg" disabled={busy || !debt?.dueDate} onClick={() => save(null)}>
            {t("dueDate.clear")}
          </Button>
          <Button size="lg" disabled={busy || !value} onClick={() => save(value)}>
            {busy ? tc("saving") : tc("save")}
          </Button>
        </div>
      }
    >
      <Field label={t("dueDate.label")} hint={value && value < today ? t("dueDate.pastHint") : undefined}>
        <input type="date" className={inputClass} value={value} onChange={(e) => setValue(e.target.value)} />
      </Field>
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

export function DebtDetail({
  kind,
  party,
  debts,
  payments,
  moreDebtsHref,
  morePaymentsHref,
  balance,
  openCount,
  businessName,
  today,
}: {
  kind: "RECEIVABLE" | "PAYABLE";
  party: { id: string; name: string; phone: string | null };
  debts: DebtItem[];
  payments: ListTx[];
  /** Next page links ("See more"); null when everything is shown. */
  moreDebtsHref: string | null;
  morePaymentsHref: string | null;
  balance: number;
  openCount: number;
  businessName: string;
  today: string;
}) {
  const t = useTranslations("debts");
  const tc = useTranslations("catalog");
  const fmt = useFmt();
  const [tab, setTab] = useState<"debts" | "payments">("debts");
  const [pay, setPay] = useState(false);
  const [editing, setEditing] = useState<DebtItem | null>(null);
  const phone = party.phone?.replace(/\D/g, "");
  const intl = intlPhone(phone);
  const msg =
    kind === "RECEIVABLE"
      ? t("detail.reminderReceivable", { name: party.name, business: businessName, amount: fmt.cop(balance) })
      : t("detail.reminderPayable", { name: party.name, business: businessName, amount: fmt.cop(balance) });

  return (
    <>
      <div role="tablist" className="sticky top-16 z-20 grid grid-cols-2 border-b border-line bg-surface md:static md:mt-2">
        {(["debts", "payments"] as const).map((k) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn("relative py-3.5 text-[17px] font-semibold", tab === k ? "text-ink" : "text-subtle")}>
            {t(`detail.tabs.${k}`)}
            {tab === k ? <span className="absolute inset-x-4 -bottom-px h-[3px] rounded-full bg-ink" /> : null}
          </button>
        ))}
      </div>

      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        {tab === "debts" ? (
          <>
            <Card className="flex items-center justify-between px-5 py-5">
              <p className="text-[28px] font-bold tnum">{fmt.cop(balance)}</p>
              <CountBadge n={openCount} tone="expense" />
            </Card>
            {balance > 0 ? (
              <div className="mt-5 flex items-start justify-between gap-4">
                <p className="pt-2 text-[17px] font-semibold">{t("detail.sendReminder")}</p>
                <div className="flex gap-5">
                  {[
                    { label: "Whatsapp", icon: MessageCircle, href: `https://wa.me/${intl}?text=${encodeURIComponent(msg)}` },
                    { label: "SMS", icon: MessageSquareText, href: `sms:${phone ?? ""}?body=${encodeURIComponent(msg)}` },
                  ].map((a) => (
                    <a key={a.label} href={a.href} target="_blank" rel="noreferrer" className="flex flex-col items-center gap-1.5 text-[15px] font-semibold">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-ink transition hover:bg-white">
                        <a.icon size={24} />
                      </span>
                      {a.label}
                    </a>
                  ))}
                </div>
              </div>
            ) : null}
            {!phone && balance > 0 ? <p className="mt-2 text-xs text-muted">{t("detail.noPhone")}</p> : null}

            <ul className="mt-5 divide-y divide-line/70 md:rounded-2xl md:border md:border-line md:bg-white">
              {debts.map((d) => {
                const inner = (
                  <>
                    <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-full", d.status === "OPEN" ? "bg-income-soft text-income" : "bg-surface text-subtle")}>
                      <Banknote size={20} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-semibold">{d.description}</p>
                      <p className="text-[14px] text-muted">
                        <span className="font-semibold text-ink-soft">{tc(d.status === "OPEN" ? "txStatus.debt" : "txStatus.settled")}</span> · {fmt.date(d.occurredAt)}
                      </p>
                      {d.status === "OPEN" && d.dueDate ? (
                        <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[13px] text-muted">
                          {t("dueDate.due", { date: fmt.date(d.dueDate) })}
                          {isOverdue(d.dueDate, today) ? <Badge tone="expense">{t("dueDate.overdue")}</Badge> : null}
                        </p>
                      ) : null}
                    </div>
                    <div className="text-right">
                      <p className={cn("text-[16px] font-bold tnum", d.status === "PAID" && "text-subtle line-through decoration-1")}>{fmt.cop(d.status === "OPEN" ? d.balance : d.originalAmount)}</p>
                      {d.status === "OPEN" && d.balance !== d.originalAmount ? <p className="text-xs text-muted tnum">{t("detail.ofAmount", { amount: fmt.cop(d.originalAmount) })}</p> : null}
                    </div>
                  </>
                );
                return (
                  <li key={d.id} className="flex items-center gap-1">
                    {d.transactionId ? (
                      <Link href={`/transactions/${d.transactionId}`} className="flex min-w-0 flex-1 items-center gap-3 py-3.5 transition hover:bg-white md:px-4">
                        {inner}
                      </Link>
                    ) : (
                      <div className="flex min-w-0 flex-1 items-center gap-3 py-3.5 md:px-4">{inner}</div>
                    )}
                    {d.status === "OPEN" ? (
                      <button
                        type="button"
                        onClick={() => setEditing(d)}
                        aria-label={t(d.dueDate ? "dueDate.edit" : "dueDate.set")}
                        title={t(d.dueDate ? "dueDate.edit" : "dueDate.set")}
                        className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition hover:bg-white md:mr-2", isOverdue(d.dueDate, today) ? "text-expense" : "text-muted")}
                      >
                        <CalendarClock size={20} />
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
            {debts.length === 0 ? <EmptyState compact title={t("detail.noDebts")} /> : null}
            <SeeMore href={moreDebtsHref} />
          </>
        ) : payments.length ? (
          <>
            <div className="-mx-4 md:mx-0 md:overflow-hidden md:rounded-2xl md:border md:border-line md:bg-white">
              <TransactionList items={payments} party={false} />
            </div>
            <SeeMore href={morePaymentsHref} />
          </>
        ) : (
          <EmptyState title={t("detail.noPaymentsTitle")} message={t("detail.noPaymentsMessage")} />
        )}

        <StickyFooter>
          <div className="flex gap-2">
            <NewDebtButton kind={kind} partyId={party.id} variant="outline" size="lg" className="w-14 shrink-0 px-0">
              <Plus size={22} />
            </NewDebtButton>
            <Button size="lg" className="flex-1" disabled={balance <= 0} onClick={() => setPay(true)}>
              {t("payment.title")}
            </Button>
          </div>
        </StickyFooter>
      </div>
      <DueDateSheet debt={editing} today={today} onClose={() => setEditing(null)} />
      <PaymentSheet open={pay} onClose={() => setPay(false)} kind={kind} partyId={party.id} outstanding={balance} label={party.name} />
    </>
  );
}

/** "See more" link that keeps the scroll position (the page re-renders with a higher limit). */
function SeeMore({ href }: { href: string | null }) {
  const t = useTranslations("common");
  if (!href) return null;
  return (
    <div className="mt-4 flex justify-center">
      <Link href={href} scroll={false} replace className="rounded-xl border border-line-strong bg-white px-5 py-2.5 text-sm font-semibold transition hover:bg-surface">
        {t("seeMore")}
      </Link>
    </div>
  );
}
