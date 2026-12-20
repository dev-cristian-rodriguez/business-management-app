import { AlarmClock, ChevronRight, Download, HandCoins, MessageCircle, Plus, Receipt, Scale, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { NewDebtButton } from "@/components/newDebtButton";
import { MainHeader } from "@/components/shell/mainHeader";
import { Avatar, Badge, buttonClass, Card, CountBadge, cn } from "@/components/ui/core";
import { StatCard } from "@/components/ui/stat";
import { CellAction, Table, TableCard, Td, Th, THead, Tr } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/emptyState";
import { getFmt } from "@/i18n/server";
import { keyOf, todayKey } from "@/lib/dates";
import { whatsappHref } from "@/lib/debts";
import { requirePage } from "@/server/auth";
import { getDebtSummary } from "@/server/queries";
import { getOverdueReceivables, OLD_DEBT_DAYS } from "@/server/queries/debts";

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
  const [t, fmt, { rows, total, activeParties, openDebts }, other, overdue] = await Promise.all([
    getTranslations("debts"),
    getFmt(),
    getDebtSummary(business.id, kind),
    // Only the totals of the other tab, for the desktop KPI cards.
    getDebtSummary(business.id, kind === "RECEIVABLE" ? "PAYABLE" : "RECEIVABLE", 1),
    tab === "receivable" ? getOverdueReceivables(business.id, today) : null,
  ]);
  const receivable = tab === "receivable" ? total : other.total;
  const payable = tab === "payable" ? total : other.total;
  const receivableParties = tab === "receivable" ? activeParties : other.activeParties;
  const payableParties = tab === "payable" ? activeParties : other.activeParties;
  const actions = (
    <>
      <a href={`/api/export/debts?kind=${tab}`} download className={buttonClass("soft", "sm", "h-10 border border-line bg-card shadow-card")}>
        <Download size={16} /> {t("reports")}
      </a>
      <NewDebtButton kind={kind} className="h-10">
        <Plus size={16} /> {t("newDebt")}
      </NewDebtButton>
    </>
  );
  const parties = t(tab === "receivable" ? "clients" : "suppliers", { count: activeParties });

  const tabs = (
    <div role="tablist" className="grid grid-cols-2 bg-brand md:inline-grid md:rounded-xl md:border md:border-line md:bg-card md:p-1 md:shadow-card">
      {(["receivable", "payable"] as const).map((k) => (
        <Link
          key={k}
          role="tab"
          aria-selected={tab === k}
          href={`/debts?tab=${k}`}
          replace
          scroll={false}
          className={cn(
            "relative py-3.5 text-center text-[17px] font-semibold md:rounded-lg md:px-6 md:py-2 md:text-sm",
            tab === k ? "text-ink md:bg-surface md:shadow-card" : "text-ink/60 hover:text-ink md:text-muted",
          )}
        >
          {t(`tabs.${k}`)}
          {tab === k ? <span className="absolute inset-x-6 bottom-0 h-[3px] rounded-full bg-inverse md:hidden" /> : null}
        </Link>
      ))}
    </div>
  );

  return (
    <>
      <MainHeader title={t("title")} subtitle={t("subtitle")} desktopActions={actions}>
        {tabs}
      </MainHeader>
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0 md:pt-5">
        <div className="mb-5 hidden gap-4 md:grid md:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t("kpi.toCollect")}
            value={fmt.cop(receivable)}
            icon={HandCoins}
            tone="income"
            valueClass={receivable > 0 ? "text-income" : undefined}
            hint={t("clients", { count: receivableParties })}
          />
          <StatCard
            label={t("kpi.toPay")}
            value={fmt.cop(payable)}
            icon={Wallet}
            tone="expense"
            valueClass={payable > 0 ? "text-expense" : undefined}
            hint={t("suppliers", { count: payableParties })}
          />
          <StatCard label={t("kpi.net")} value={fmt.cop(receivable - payable)} icon={Scale} tone="info" hint={t("kpi.netHint")} />
          <StatCard
            label={t("kpi.overdue")}
            value={overdue ? fmt.cop(overdue.total) : fmt.group(openDebts)}
            icon={overdue ? AlarmClock : Receipt}
            tone={overdue && overdue.count > 0 ? "warn" : "neutral"}
            hint={overdue ? t("kpi.overdueHint", { count: overdue.count }) : t("kpi.openHint", { count: openDebts })}
          />
        </div>
        <Card className="p-5 md:hidden">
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

        <div className={cn("md:grid md:items-start md:gap-5", overdue && overdue.count > 0 && "xl:grid-cols-[minmax(0,1fr)_360px]")}>
          {overdue && overdue.count > 0 ? (
            <Card className="mt-4 overflow-hidden md:mt-0 xl:col-start-2 xl:row-start-1">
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

          <div className="mt-4 space-y-3 md:hidden">
            {rows.length === 0 ? (
              <Card>
                <EmptyState
                  title={tab === "receivable" ? t("empty.receivableTitle") : t("empty.payableTitle")}
                  message={tab === "receivable" ? t("empty.receivableMessage") : t("empty.payableMessage")}
                />
              </Card>
            ) : (
              rows.map((r) => (
                <Link
                  key={r.partyId}
                  href={`/debts/${tab}/${r.partyId}`}
                  className="flex items-center gap-3 rounded-2xl border border-line bg-card px-5 py-4 shadow-card transition hover:border-ink/25"
                >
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
          <div className="hidden min-w-0 md:block xl:col-start-1 xl:row-start-1">
            {rows.length === 0 ? (
              <Card>
                <EmptyState
                  title={tab === "receivable" ? t("empty.receivableTitle") : t("empty.payableTitle")}
                  message={tab === "receivable" ? t("empty.receivableMessage") : t("empty.payableMessage")}
                />
              </Card>
            ) : (
              <TableCard
                title={t(`tabs.${tab}`)}
                actions={<CountBadge n={openDebts} tone={tab === "receivable" ? "income" : "expense"} />}
                footer={
                  <div className="flex items-center justify-between">
                    <span className="text-muted">{parties}</span>
                    <span className="text-muted">
                      {t("table.total")} <span className={cn("ml-2 font-semibold tnum", tab === "receivable" ? "text-income" : "text-expense")}>{fmt.cop(total)}</span>
                    </span>
                  </div>
                }
              >
                <Table>
                  <THead sticky>
                    <Th>{t("table.contact")}</Th>
                    <Th align="center">{t("table.open")}</Th>
                    <Th>{t("table.lastMovement")}</Th>
                    <Th>{t("table.status")}</Th>
                    <Th align="right">{t("table.balance")}</Th>
                    <Th align="right">
                      <span className="sr-only">{t("table.actions")}</span>
                    </Th>
                  </THead>
                  <tbody>
                    {rows.map((r) => {
                      const age = r.lastMovement ? daysBetween(keyOf(new Date(r.lastMovement)), today) : null;
                      const stale = r.balance > 0 && age != null && age > OLD_DEBT_DAYS;
                      return (
                        <Tr key={r.partyId} href={`/debts/${tab}/${r.partyId}`} label={r.name}>
                          <Td>
                            <div className="flex min-w-0 items-center gap-3">
                              <Avatar name={r.name} size="sm" />
                              <div className="min-w-0">
                                <p className="max-w-[260px] truncate font-semibold">{r.name}</p>
                                {r.phone ? <p className="text-xs text-muted tnum">{r.phone}</p> : null}
                              </div>
                            </div>
                          </Td>
                          <Td align="center" className="tnum">
                            {r.openCount > 0 ? <span className="font-semibold">{r.openCount}</span> : <span className="text-subtle">—</span>}
                          </Td>
                          <Td className="whitespace-nowrap text-muted">
                            {r.lastMovement ? (
                              <>
                                <span className="tnum">{fmt.date(r.lastMovement)}</span>
                                {age != null && r.balance > 0 ? <span className={cn("ml-2 text-xs", stale ? "font-semibold text-warn" : "text-subtle")}>{t("table.age", { days: age })}</span> : null}
                              </>
                            ) : (
                              "—"
                            )}
                          </Td>
                          <Td>
                            {r.balance > 0 ? (
                              <Badge tone={stale ? "warn" : tab === "receivable" ? "income" : "expense"}>{stale ? t("table.stale") : t("table.pending")}</Badge>
                            ) : (
                              <Badge tone="neutral">{t("upToDate")}</Badge>
                            )}
                          </Td>
                          <Td align="right" className={cn("whitespace-nowrap font-semibold tnum", r.balance === 0 ? "text-subtle" : tab === "receivable" ? "text-income" : "text-expense")}>
                            {fmt.cop(r.balance)}
                          </Td>
                          <Td align="right" className="w-16">
                            {tab === "receivable" && r.balance > 0 && r.phone ? (
                              <CellAction>
                                <a
                                  href={whatsappHref(r.phone, t("detail.reminderReceivable", { name: r.name, business: business.name, amount: fmt.cop(r.balance) }))}
                                  target="_blank"
                                  rel="noreferrer"
                                  aria-label={t("overdue.remind", { name: r.name })}
                                  title={t("overdue.remind", { name: r.name })}
                                  className="flex h-8 w-8 items-center justify-center rounded-lg text-income transition hover:bg-income-soft"
                                >
                                  <MessageCircle size={16} />
                                </a>
                              </CellAction>
                            ) : null}
                          </Td>
                        </Tr>
                      );
                    })}
                  </tbody>
                </Table>
              </TableCard>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
