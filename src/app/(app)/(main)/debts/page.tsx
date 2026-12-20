import { AlarmClock, ChevronRight, Download, MessageCircle, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { NewDebtButton } from "@/components/newDebtButton";
import { MainHeader } from "@/components/shell/mainHeader";
import { Badge, Card, CountBadge, cn } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/emptyState";
import { getFmt } from "@/i18n/server";
import { keyOf, todayKey } from "@/lib/dates";
import { whatsappHref } from "@/lib/debts";
import { requirePage } from "@/server/auth";
import { getDebtSummary } from "@/server/queries";
import { getOverdueReceivables } from "@/server/queries/debts";

/** Overdue rows shown before "show all". */
const OVERDUE_PREVIEW = 5;
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("debts");
  return { title: t("title") };
}

export default async function DebtsPage({ searchParams }: { searchParams: Promise<{ tab?: string; overdue?: string }> }) {
  const { tab: raw, overdue: overdueParam } = await searchParams;
  const tab = raw === "payable" ? "payable" : "receivable";
  const kind = tab === "receivable" ? "RECEIVABLE" : "PAYABLE";
  const showAllOverdue = overdueParam === "all";
  const { business } = await requirePage();
  const today = todayKey();
  const [t, fmt, { rows, total, activeParties, openDebts }, overdue] = await Promise.all([
    getTranslations("debts"),
    getFmt(),
    getDebtSummary(business.id, kind),
    tab === "receivable" ? getOverdueReceivables(business.id, today) : null,
  ]);
  const parties = t(tab === "receivable" ? "clients" : "suppliers", { count: activeParties });

  const tabs = (
    <div role="tablist" className="grid grid-cols-2 bg-brand md:rounded-2xl md:border md:border-line md:bg-white md:p-1 md:shadow-card">
      {(["receivable", "payable"] as const).map((k) => (
        <Link
          key={k}
          role="tab"
          aria-selected={tab === k}
          href={`/debts?tab=${k}`}
          replace
          scroll={false}
          className={cn("relative py-3.5 text-center text-[17px] font-semibold md:rounded-xl md:py-2.5", tab === k ? "text-ink md:bg-ink md:text-white" : "text-ink/60 hover:text-ink md:text-muted")}
        >
          {t(`tabs.${k}`)}
          {tab === k ? <span className="absolute inset-x-6 bottom-0 h-[3px] rounded-full bg-ink md:hidden" /> : null}
        </Link>
      ))}
    </div>
  );

  return (
    <>
      <MainHeader title={t("title")}>{tabs}</MainHeader>
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[28px] font-bold leading-tight tnum">{fmt.cop(total)}</p>
              <p className="mt-1 text-[16px] text-ink-soft">{parties}</p>
            </div>
            <CountBadge n={openDebts} tone={tab === "receivable" ? "income" : "expense"} />
          </div>
          <div className="mt-4 flex items-center justify-between border-t border-line pt-4">
            <a href={`/api/export/debts?kind=${tab}`} download className="flex items-center gap-2 text-[15px] font-medium underline underline-offset-4">
              <Download size={16} /> {t("reports")}
            </a>
            <NewDebtButton kind={kind}>
              <Plus size={16} /> {t("newDebt")}
            </NewDebtButton>
          </div>
        </Card>

        {overdue && overdue.count > 0 ? (
          <Card className="mt-4 overflow-hidden">
            <div className="flex items-center gap-3 border-b border-line bg-warn-soft/60 px-5 py-3.5">
              <AlarmClock size={20} className="shrink-0 text-warn" />
              <div className="min-w-0 flex-1">
                <p className="text-[16px] font-semibold">{t("overdue.title")}</p>
                <p className="text-sm text-ink-soft">{t("overdue.summary", { count: overdue.count, amount: fmt.cop(overdue.total) })}</p>
              </div>
            </div>
            <ul className="divide-y divide-line">
              {(showAllOverdue ? overdue.rows : overdue.rows.slice(0, OVERDUE_PREVIEW)).map((d) => {
                const message =
                  d.reason === "overdue" && d.dueDate
                    ? t("overdue.reminder", { name: d.name, business: business.name, amount: fmt.cop(d.balance), date: fmt.date(d.dueDate) })
                    : t("detail.reminderReceivable", { name: d.name, business: business.name, amount: fmt.cop(d.balance) });
                return (
                  <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                    <Link href={`/debts/receivable/${d.partyId}`} className="min-w-0 flex-1 hover:underline">
                      <p className="truncate text-[16px] font-semibold">{d.name}</p>
                      <p className="truncate text-sm text-muted">{d.description}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <span className="text-[15px] font-bold tnum">{fmt.cop(d.balance)}</span>
                        {d.reason === "overdue" && d.dueDate ? (
                          <Badge tone="expense">{t("overdue.badgeDue", { date: fmt.dayMonth(d.dueDate) })}</Badge>
                        ) : (
                          <Badge tone="warn">{t("overdue.badgeOld", { days: daysBetween(keyOf(new Date(d.occurredAt)), today) })}</Badge>
                        )}
                      </div>
                    </Link>
                    <a
                      href={whatsappHref(d.phone, message)}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={t("overdue.remind", { name: d.name })}
                      title={t("overdue.remind", { name: d.name })}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-income text-white transition hover:brightness-110"
                    >
                      <MessageCircle size={20} />
                    </a>
                  </li>
                );
              })}
            </ul>
            {overdue.count > OVERDUE_PREVIEW ? (
              <Link
                href={showAllOverdue ? "/debts?tab=receivable" : "/debts?tab=receivable&overdue=all"}
                replace
                scroll={false}
                className="block border-t border-line px-5 py-3 text-center text-[15px] font-medium underline underline-offset-4"
              >
                {showAllOverdue ? t("overdue.showLess") : t("overdue.showAll", { count: overdue.count })}
              </Link>
            ) : null}
          </Card>
        ) : null}

        <div className="mt-4 space-y-3">
          {rows.length === 0 ? (
            <Card>
              <EmptyState
                title={tab === "receivable" ? t("empty.receivableTitle") : t("empty.payableTitle")}
                message={tab === "receivable" ? t("empty.receivableMessage") : t("empty.payableMessage")}
              />
            </Card>
          ) : (
            rows.map((r) => (
              <Link key={r.partyId} href={`/debts/${tab}/${r.partyId}`} className="flex items-center gap-3 rounded-2xl border border-line bg-white px-5 py-4 shadow-card transition hover:border-ink/25">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[17px] font-bold">{r.name}</p>
                  <p className={cn("text-[17px] tnum", r.balance === 0 ? "text-subtle" : "text-ink-soft")}>{fmt.cop(r.balance)}</p>
                  {r.lastMovement ? <p className="text-xs text-subtle">{t("lastMovement", { date: fmt.date(r.lastMovement) })}</p> : null}
                </div>
                {r.openCount > 0 ? <CountBadge n={r.openCount} tone={tab === "receivable" ? "income" : "expense"} /> : <span className="text-sm font-medium text-income">{t("upToDate")}</span>}
                <ChevronRight size={20} className="text-ink" />
              </Link>
            ))
          )}
        </div>
      </div>
    </>
  );
}
