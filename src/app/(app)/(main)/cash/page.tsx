import type { PaymentMethod } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CashClosingForm } from "@/components/cashClosingForm";
import { MainHeader } from "@/components/shell/mainHeader";
import { ArrowDownLeft, ArrowUpRight, CalendarDays, ChevronLeft, ChevronRight, Wallet } from "lucide-react";
import { Badge, Card, cn, SectionTitle } from "@/components/ui/core";
import { StatCard } from "@/components/ui/stat";
import { Table, TableCard, Td, Th, THead, Tr } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/emptyState";
import { MethodIcon } from "@/components/ui/icons";
import { getFmt } from "@/i18n/server";
import { PAYMENT_METHODS } from "@/lib/catalog";
import { addDays, isDateKey, todayKey } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { getCashDay } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("cash");
  return { title: t("title") };
}

export default async function CashPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { date: rawDate } = await searchParams;
  const today = todayKey();
  const date = isDateKey(rawDate) && rawDate <= today ? rawDate : today;
  const { business } = await requirePage();
  const [t, tc, tcat, fmt] = await Promise.all([getTranslations("cash"), getTranslations("common"), getTranslations("catalog"), getFmt()]);
  const d = await getCashDay(business.id, date);
  const methods = PAYMENT_METHODS.filter((m) => (d.income[m] ?? 0) || (d.expense[m] ?? 0));

  const totalIn = methods.reduce((s, m) => s + (d.income[m] ?? 0), 0);
  const totalOut = methods.reduce((s, m) => s + (d.expense[m] ?? 0), 0);
  const dayLabel = date === today ? tc("today") : fmt.dayMonthLong(date);
  const prevHref = `/cash?date=${addDays(date, -1)}`;
  const nextHref = date < today ? `/cash?date=${addDays(date, 1)}` : "#";
  const differenceText = (diff: number) => (diff === 0 ? t("balanced") : diff > 0 ? t("over", { amount: fmt.cop(diff) }) : t("short", { amount: fmt.cop(-diff) }));

  const dayNav = (
    <div className="hidden items-center rounded-xl border border-line bg-card p-1 shadow-card md:flex">
      <Link
        href={prevHref}
        replace
        className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-surface hover:text-ink"
        aria-label={tc("previous")}
        title={tc("previous")}
      >
        <ChevronLeft size={17} />
      </Link>
      <span className="flex min-w-36 items-center justify-center gap-2 px-2 text-sm font-semibold capitalize">
        <CalendarDays size={15} className="text-muted" /> {dayLabel}
      </span>
      <Link
        href={nextHref}
        replace
        aria-disabled={date >= today}
        aria-label={tc("next")}
        title={tc("next")}
        className={cn("flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:bg-surface hover:text-ink", date >= today && "pointer-events-none opacity-40")}
      >
        <ChevronRight size={17} />
      </Link>
      {date !== today ? (
        <Link href="/cash" replace className="ml-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-info transition hover:bg-info-soft">
          {tc("today")}
        </Link>
      ) : null}
    </div>
  );

  return (
    <>
      <MainHeader title={t("title")} subtitle={t("subtitle")} desktopActions={dayNav} />
      <div className="px-4 pt-4 md:px-0">
        <div className="mb-4 flex items-center justify-between gap-2 md:hidden">
          <Link href={prevHref} replace className="rounded-xl border border-line bg-card px-3 py-2 text-sm font-semibold hover:bg-surface">
            ← {tc("previous")}
          </Link>
          <p className="text-center font-semibold capitalize">{dayLabel}</p>
          <Link
            href={nextHref}
            replace
            aria-disabled={date >= today}
            className={cn("rounded-xl border border-line bg-card px-3 py-2 text-sm font-semibold hover:bg-surface", date >= today && "pointer-events-none opacity-40")}
          >
            {tc("next")} →
          </Link>
        </div>

        <div className="mb-5 hidden gap-4 md:grid md:grid-cols-3">
          <StatCard label={t("kpi.cashIn")} value={fmt.cop(d.cashIn)} icon={ArrowDownLeft} tone="income" valueClass="text-income" hint={t("kpi.allMethods", { amount: fmt.cop(totalIn) })} />
          <StatCard label={t("kpi.cashOut")} value={fmt.cop(d.cashOut)} icon={ArrowUpRight} tone="expense" valueClass="text-expense" hint={t("kpi.allMethods", { amount: fmt.cop(totalOut) })} />
          <StatCard label={t("kpi.net")} value={fmt.cop(d.cashIn - d.cashOut)} icon={Wallet} tone="info" hint={t("kpi.netHint")} />
        </div>

        <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:items-start xl:gap-6">
          <div className="min-w-0">
            <Card className="divide-y divide-line overflow-hidden md:hidden">
              {methods.length ? (
                methods.map((m: PaymentMethod) => (
                  <div key={m} className="flex items-center gap-3 px-4 py-3">
                    <MethodIcon method={m} size={24} />
                    <span className="flex-1 font-medium">{tcat(`method.${m}`)}</span>
                    <span className="text-sm tnum text-income">+{fmt.cop(d.income[m] ?? 0)}</span>
                    <span className="w-28 text-right text-sm tnum text-expense">−{fmt.cop(d.expense[m] ?? 0)}</span>
                  </div>
                ))
              ) : (
                <EmptyState compact title={t("emptyDay.title")} message={t("emptyDay.message")} />
              )}
            </Card>
            <TableCard className="hidden md:block" title={t("byMethod")}>
              {methods.length ? (
                <Table>
                  <THead>
                    <Th>{t("table.method")}</Th>
                    <Th align="right">{t("table.in")}</Th>
                    <Th align="right">{t("table.out")}</Th>
                    <Th align="right">{t("table.net")}</Th>
                  </THead>
                  <tbody>
                    {methods.map((m: PaymentMethod) => {
                      const net = (d.income[m] ?? 0) - (d.expense[m] ?? 0);
                      return (
                        <Tr key={m}>
                          <Td>
                            <div className="flex items-center gap-3">
                              <MethodIcon method={m} size={22} />
                              <span className="font-medium">{tcat(`method.${m}`)}</span>
                            </div>
                          </Td>
                          <Td align="right" className="text-income tnum">
                            +{fmt.cop(d.income[m] ?? 0)}
                          </Td>
                          <Td align="right" className="text-expense tnum">
                            −{fmt.cop(d.expense[m] ?? 0)}
                          </Td>
                          <Td align="right" className="font-semibold tnum">
                            {fmt.cop(net)}
                          </Td>
                        </Tr>
                      );
                    })}
                    <tr className="bg-surface/50 font-semibold">
                      <td className="px-4 py-3 pl-5">{tc("total")}</td>
                      <td className="px-4 py-3 text-right text-income tnum">+{fmt.cop(totalIn)}</td>
                      <td className="px-4 py-3 text-right text-expense tnum">−{fmt.cop(totalOut)}</td>
                      <td className="px-4 py-3 pr-5 text-right tnum">{fmt.cop(totalIn - totalOut)}</td>
                    </tr>
                  </tbody>
                </Table>
              ) : (
                <EmptyState compact title={t("emptyDay.title")} message={t("emptyDay.message")} />
              )}
            </TableCard>

            <SectionTitle>{t("countTitle")}</SectionTitle>
            <CashClosingForm key={date} date={date} cashIn={d.cashIn} cashOut={d.cashOut} suggestedOpening={d.suggestedOpening} />
          </div>

          <div className="min-w-0">
            <div className="md:hidden">
              <SectionTitle>{t("recentTitle")}</SectionTitle>
              <Card className="mb-8 divide-y divide-line overflow-hidden">
                {d.recent.length ? (
                  d.recent.map((c) => (
                    <div key={c.id} className="flex items-center gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold">{fmt.date(c.date)}</p>
                        <p className="text-xs text-muted">
                          {fmt.time(c.createdAt)}
                          {c.user ? ` · ${c.user.name}` : ""}
                          {c.note ? ` · ${c.note}` : ""}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold tnum">{fmt.cop(c.countedCash)}</p>
                        <p className={cn("text-xs font-semibold", c.difference === 0 ? "text-income" : "text-warn")}>{differenceText(c.difference)}</p>
                      </div>
                    </div>
                  ))
                ) : (
                  <EmptyState compact title={t("noClosings.title")} message={t("noClosings.message")} />
                )}
              </Card>
            </div>
            <TableCard className="mb-8 mt-6 hidden md:block xl:mt-0" title={t("recentTitle")}>
              {d.recent.length ? (
                <Table>
                  <THead>
                    <Th>{t("table.date")}</Th>
                    <Th>{t("table.by")}</Th>
                    <Th align="right">{t("table.counted")}</Th>
                    <Th align="right">{t("table.difference")}</Th>
                  </THead>
                  <tbody>
                    {d.recent.map((c) => (
                      <Tr key={c.id}>
                        <Td>
                          <p className="font-semibold tnum">{fmt.date(c.date)}</p>
                          <p className="max-w-[220px] truncate text-xs text-muted">
                            {fmt.time(c.createdAt)}
                            {c.note ? ` · ${c.note}` : ""}
                          </p>
                        </Td>
                        <Td className="text-muted">{c.user?.name ?? "—"}</Td>
                        <Td align="right" className="font-semibold tnum">
                          {fmt.cop(c.countedCash)}
                        </Td>
                        <Td align="right">
                          <Badge tone={c.difference === 0 ? "income" : "warn"}>{differenceText(c.difference)}</Badge>
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              ) : (
                <EmptyState compact title={t("noClosings.title")} message={t("noClosings.message")} />
              )}
            </TableCard>
          </div>
        </div>
      </div>
    </>
  );
}
