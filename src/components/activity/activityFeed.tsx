"use client";

import {
  Activity, ArrowDownLeft, ArrowUpRight, Boxes, ChevronRight, Download, FileText, HandCoins, Package, PackageCheck, PackageX, Pencil, Repeat, Store, Tags, Trash2,
  UserCog, UserMinus, UserPlus, UserX, Wallet, type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFmt } from "@/i18n/client";
import { cn } from "../ui/core";
import { Sheet } from "../ui/sheet";
import { txKind, type ActivityIcon, type ActivityTone, type DeletedTx } from "./describe";

export type ActivityRow = { id: string; icon: ActivityIcon; tone: ActivityTone; text: string; who: string; time: string; when: string; deleted: DeletedTx | null };
export type ActivityDay = { key: string; label: string; rows: ActivityRow[] };

const ICONS: Record<ActivityIcon, LucideIcon> = {
  sale: ArrowUpRight, expense: ArrowDownLeft, payment: HandCoins, edit: Pencil, delete: Trash2, product: Package, productEdit: PackageCheck, productDelete: PackageX,
  stock: Boxes, quote: FileText, recurring: Repeat, cash: Wallet, memberAdd: UserPlus, memberRole: UserCog, memberRemove: UserMinus, business: Store, category: Tags,
  contactDelete: UserX, export: Download, other: Activity,
};
const TONES: Record<ActivityTone, string> = {
  income: "bg-income-soft text-income",
  expense: "bg-expense-soft text-expense",
  info: "bg-info-soft text-info",
  warn: "bg-warn-soft text-warn",
  neutral: "bg-surface text-ink-soft",
};

function RowBody({ row }: { row: ActivityRow }) {
  const Icon = ICONS[row.icon];
  return (
    <>
      <span className={cn("flex h-10 w-10 shrink-0 items-center justify-center rounded-full", TONES[row.tone])} aria-hidden>
        <Icon size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-medium leading-snug">{row.text}</span>
        <span className="mt-0.5 block truncate text-[13px] text-muted">
          <span className="font-semibold text-ink-soft">{row.who}</span> · {row.time}
        </span>
      </span>
    </>
  );
}

/** Activity log grouped by day. Deleted transactions open a sheet with everything that was removed. */
export function ActivityFeed({ days }: { days: ActivityDay[] }) {
  const t = useTranslations("audit");
  const [open, setOpen] = useState<ActivityRow | null>(null);
  return (
    <>
      {days.map((day) => (
        <section key={day.key} className="mt-5 first:mt-0">
          <h2 className="mb-2 px-1 text-[13px] font-semibold uppercase tracking-wide text-subtle">{day.label}</h2>
          <ul className="divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-white shadow-card">
            {day.rows.map((row) => (
              <li key={row.id}>
                {row.deleted ? (
                  <button type="button" onClick={() => setOpen(row)} className="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-surface/70" aria-label={`${row.text}. ${t("detail.open")}`}>
                    <RowBody row={row} />
                    <ChevronRight size={18} className="shrink-0 text-subtle" />
                  </button>
                ) : (
                  <div className="flex items-center gap-3 px-4 py-3">
                    <RowBody row={row} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      <DeletedTxSheet row={open} onClose={() => setOpen(null)} />
    </>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <dt className="text-[14px] text-muted">{label}</dt>
      <dd className="text-right text-[14.5px] font-medium">{value}</dd>
    </div>
  );
}

function DeletedTxSheet({ row, onClose }: { row: ActivityRow | null; onClose: () => void }) {
  const t = useTranslations("audit");
  const tc = useTranslations("catalog");
  const fmt = useFmt();
  const d = row?.deleted;
  if (!row || !d) return null;
  return (
    <Sheet open onClose={onClose} title={t("detail.title", { kind: txKind(d), number: d.number })} subtitle={t("detail.deletedBy", { name: row.who, when: row.when })}>
      <p className={cn("text-[28px] font-bold tnum", d.type === "INCOME" ? "text-income" : "text-expense")}>{fmt.cop(d.amount)}</p>
      <dl className="mt-2 divide-y divide-line">
        {d.occurredAt ? <Line label={t("detail.originalDate")} value={fmt.longDateTime(d.occurredAt)} /> : null}
        <Line label={t("detail.status")} value={tc(d.status === "CREDIT" ? "txStatus.debt" : "txStatus.paid")} />
        {d.party ? <Line label={t("detail.party")} value={d.party} /> : null}
        {d.description ? <Line label={t("detail.description")} value={d.description} /> : null}
      </dl>

      <h3 className="mt-5 text-[14px] font-semibold">{t("detail.items")}</h3>
      {d.items.length ? (
        <ul className="mt-1 divide-y divide-line rounded-xl border border-line">
          {d.items.map((i, n) => (
            <li key={n} className="flex items-center justify-between gap-3 px-3 py-2.5 text-[14px]">
              <span className="min-w-0">
                <span className="block truncate font-medium">{i.name}</span>
                <span className="block text-[13px] text-muted">
                  {fmt.qty(i.quantity)} × {fmt.cop(i.unitPrice)}
                </span>
              </span>
              <span className="shrink-0 font-semibold tnum">{fmt.cop(i.subtotal)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-[14px] text-muted">{t("detail.none")}</p>
      )}

      <h3 className="mt-5 text-[14px] font-semibold">{t("detail.payments")}</h3>
      {d.payments.length ? (
        <ul className="mt-1 divide-y divide-line rounded-xl border border-line">
          {d.payments.map((p, n) => (
            <li key={n} className="flex items-center justify-between px-3 py-2.5 text-[14px]">
              <span>{tc(`method.${p.method}`)}</span>
              <span className="font-semibold tnum">{fmt.cop(p.amount)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-[14px] text-muted">{t("detail.none")}</p>
      )}

      {d.notes ? (
        <>
          <h3 className="mt-5 text-[14px] font-semibold">{t("detail.notes")}</h3>
          <p className="mt-1 whitespace-pre-wrap rounded-xl bg-surface px-3 py-2.5 text-[14px]">{d.notes}</p>
        </>
      ) : null}
    </Sheet>
  );
}
