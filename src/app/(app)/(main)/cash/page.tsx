import type { PaymentMethod } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { CashClosingForm } from "@/components/cashClosingForm";
import { MainHeader } from "@/components/shell/mainHeader";
import { Card, cn, SectionTitle } from "@/components/ui/core";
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

  return (
    <>
      <MainHeader title={t("title")} />
      <div className="px-4 pt-4 md:px-0">
        <div className="mb-4 flex items-center justify-between gap-2">
          <Link href={`/cash?date=${addDays(date, -1)}`} replace className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold hover:bg-surface">
            ← {tc("previous")}
          </Link>
          <p className="text-center font-semibold capitalize">{date === today ? tc("today") : fmt.dayMonthLong(date)}</p>
          <Link href={date < today ? `/cash?date=${addDays(date, 1)}` : "#"} replace aria-disabled={date >= today} className={cn("rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold hover:bg-surface", date >= today && "pointer-events-none opacity-40")}>
            {tc("next")} →
          </Link>
        </div>

        <Card className="divide-y divide-line overflow-hidden">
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

        <SectionTitle>{t("countTitle")}</SectionTitle>
        <CashClosingForm key={date} date={date} cashIn={d.cashIn} cashOut={d.cashOut} suggestedOpening={d.suggestedOpening} />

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
                  <p className={cn("text-xs font-semibold", c.difference === 0 ? "text-income" : "text-warn")}>{c.difference === 0 ? t("balanced") : c.difference > 0 ? t("over", { amount: fmt.cop(c.difference) }) : t("short", { amount: fmt.cop(-c.difference) })}</p>
                </div>
              </div>
            ))
          ) : (
            <EmptyState compact title={t("noClosings.title")} message={t("noClosings.message")} />
          )}
        </Card>
      </div>
    </>
  );
}
