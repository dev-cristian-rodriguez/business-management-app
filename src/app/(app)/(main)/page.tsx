import { AlertCircle, ArrowDownLeft, ArrowUpRight, ChevronRight, FileText, HandCoins, PackagePlus, UserPlus } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { OpenSaleButton } from "@/components/openSaleButton";
import { ProductThumb } from "@/components/productThumb";
import { MainHeader } from "@/components/shell/mainHeader";
import { QuickActions } from "@/components/shell/quickActions";
import { TransactionList } from "@/components/transactionList";
import { Card, cn, SectionTitle } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/emptyState";
import { hourOf, todayKey } from "@/lib/dates";
import { getFmt } from "@/i18n/server";
import { requirePage } from "@/server/auth";
import { DueRecurring } from "@/components/dueRecurring";
import { DesktopDashboard } from "@/components/home/desktopDashboard";
import { RangeTabs } from "@/components/home/rangeTabs";
import { can } from "@/lib/catalog";
import { getDashboard, getDueRecurring, getHome, isDashboardRange } from "@/server/queries";

/** Message key (namespace `home`) for the time-of-day greeting. */
function greeting() {
  const h = hourOf();
  return h < 12 ? "greeting.morning" : h < 19 ? "greeting.afternoon" : "greeting.evening";
}

export default async function HomePage({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { business, user, role } = await requirePage();
  const rangeParam = Number((await searchParams).range);
  const range = isDashboardRange(rangeParam) ? rangeParam : 30;
  const [t, tc, fmt] = await Promise.all([getTranslations("home"), getTranslations("common"), getFmt()]);
  const today = todayKey();
  const [h, due, dash] = await Promise.all([getHome(business.id, today), getDueRecurring(business.id, today), getDashboard(business.id, today, range)]);
  const max = Math.max(1, ...h.days.flatMap((d) => [d.income, d.expense]));
  const todayBalance = h.today.income - h.today.expense;
  const monthBalance = h.month.income - h.month.expense;

  const shortcuts = [
    { label: t("shortcuts.newSale"), icon: ArrowUpRight, tone: "bg-income-soft text-income", sale: true },
    { label: t("shortcuts.newExpense"), icon: ArrowDownLeft, tone: "bg-expense-soft text-expense", href: "/expenses/new" },
    { label: t("shortcuts.product"), icon: PackagePlus, tone: "bg-brand-soft text-amber-800", href: "/inventory/new" },
    { label: t("shortcuts.client"), icon: UserPlus, tone: "bg-info-soft text-info", href: "/clients" },
    { label: t("shortcuts.quote"), icon: FileText, tone: "bg-violet-50 text-violet-700", href: "/quotes/new" },
  ];

  return (
    <>
      <MainHeader
        title={t(greeting(), { name: user.name.split(" ")[0] })}
        subtitle={t("dashboard.subtitle", { business: business.name, date: `${fmt.weekday(today)}, ${fmt.dayMonthLong(today)}` })}
        actions={<RangeTabs value={range} />}
      />
      <DesktopDashboard home={h} dash={dash} due={due} canSkip={can.manageCatalog(role)} today={today} />
      {/* Mobile home (unchanged). */}
      <div className="flex flex-1 flex-col px-4 pt-4 md:hidden">
        <div className="overflow-hidden rounded-2xl bg-inverse text-white shadow-float">
          <div className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm text-white/70">{t("today.title", { date: fmt.dayMonthLong(today) })}</p>
              <Link href="/balance?period=day" className="flex items-center gap-0.5 text-sm font-medium text-brand">
                {t("today.see")} <ChevronRight size={16} />
              </Link>
            </div>
            <p className={cn("mt-1 text-[34px] font-bold leading-tight tnum", todayBalance < 0 && "text-rose-300")}>{fmt.cop(todayBalance)}</p>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[15px]">
              <span className="flex items-center gap-1.5">
                <ArrowUpRight size={16} className="text-emerald-300" /> <span className="text-white/60">{t("today.income")}</span> <span className="font-semibold tnum">{fmt.cop(h.today.income)}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <ArrowDownLeft size={16} className="text-rose-300" /> <span className="text-white/60">{t("today.expense")}</span> <span className="font-semibold tnum">{fmt.cop(h.today.expense)}</span>
              </span>
            </div>
          </div>
          <div className="flex h-24 items-end gap-2 border-t border-white/10 bg-white/[0.03] px-5 pb-3 pt-4" aria-label={t("today.last7Days")}>
            {h.days.map((d) => (
              <div key={d.key} className="flex flex-1 flex-col items-center gap-1.5" title={`${fmt.date(d.key)}: +${fmt.cop(d.income)} / -${fmt.cop(d.expense)}`}>
                <div className="flex h-14 w-full items-end justify-center gap-1">
                  <span className="w-2 rounded-t-sm bg-emerald-400/90" style={{ height: `${Math.max(3, Math.sqrt(d.income / max) * 100)}%` }} />
                  <span className="w-2 rounded-t-sm bg-rose-400/90" style={{ height: `${Math.max(3, Math.sqrt(d.expense / max) * 100)}%` }} />
                </div>
                <span className={cn("text-[11px] capitalize", d.key === today ? "font-semibold text-white" : "text-white/50")}>{d.key === today ? tc("today") : fmt.weekday(d.key)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="no-scrollbar -mx-4 mt-4 flex gap-3 overflow-x-auto px-4 md:mx-0 md:grid md:grid-cols-5 md:px-0">
          {shortcuts.map((s) => {
            const inner = (
              <>
                <span className={cn("flex h-12 w-12 items-center justify-center rounded-2xl", s.tone)}>
                  <s.icon size={22} />
                </span>
                <span className="text-[13px] font-semibold">{s.label}</span>
              </>
            );
            const cls = "flex w-[84px] shrink-0 flex-col items-center gap-2 rounded-2xl border border-line bg-card py-3 shadow-card transition hover:border-ink/25 md:w-auto";
            return s.sale ? (
              <OpenSaleButton key={s.label} className={cls}>
                {inner}
              </OpenSaleButton>
            ) : (
              <Link key={s.label} href={s.href!} className={cls}>
                {inner}
              </Link>
            );
          })}
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3">
          <Link href="/debts?tab=receivable">
            <Card className="h-full p-4 transition hover:border-ink/25">
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-muted">
                <HandCoins size={15} /> {t("receivable")}
              </p>
              <p className="mt-1 text-[20px] font-bold text-income tnum">{fmt.cop(h.receivable.total)}</p>
              <p className="text-xs text-subtle">{t("pendingDebts", { count: h.receivable.count })}</p>
            </Card>
          </Link>
          <Link href="/debts?tab=payable">
            <Card className="h-full p-4 transition hover:border-ink/25">
              <p className="flex items-center gap-1.5 text-[13px] font-medium text-muted">
                <HandCoins size={15} /> {t("payable")}
              </p>
              <p className="mt-1 text-[20px] font-bold text-expense tnum">{fmt.cop(h.payable.total)}</p>
              <p className="text-xs text-subtle">{t("pendingDebts", { count: h.payable.count })}</p>
            </Card>
          </Link>
          <Link href="/balance" className="col-span-2 md:col-span-1">
            <Card className="h-full p-4 transition hover:border-ink/25">
              <p className="text-[13px] font-medium text-muted">{t("monthBalance")}</p>
              <p className={cn("mt-1 text-[20px] font-bold tnum", monthBalance < 0 ? "text-expense" : "text-ink")}>{fmt.cop(monthBalance)}</p>
              <p className="text-xs text-subtle">
                {t("monthSummary", { income: fmt.cop(h.month.income), expense: fmt.cop(h.month.expense) })}
              </p>
            </Card>
          </Link>
        </div>

        <DueRecurring items={due} canSkip={can.manageCatalog(role)} />

        {h.lowStock.length ? (
          <>
            <SectionTitle
              action={
                <Link href="/inventory?filter=low" className="text-sm font-medium text-info">
                  {t("lowStock.seeAll")}
                </Link>
              }
            >
              <span className="flex items-center gap-2">
                <AlertCircle size={18} className="text-expense" /> {t("lowStock.title")}
              </span>
            </SectionTitle>
            <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 md:mx-0 md:px-0">
              {h.lowStock.map((p) => (
                <Link key={p.id} href="/inventory?filter=low" className="flex w-60 shrink-0 items-center gap-3 rounded-2xl border border-line bg-card p-3 shadow-card">
                  <ProductThumb imageId={p.imageId} icon={p.icon} name={p.name} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{p.name}</p>
                    <p className="text-xs font-semibold text-expense">{p.stockQty <= 0 ? t("lowStock.outOfStock") : t("lowStock.left", { qty: fmt.qty(p.stockQty) })}</p>
                  </div>
                </Link>
              ))}
            </div>
          </>
        ) : null}

        <SectionTitle
          action={
            <Link href="/balance" className="text-sm font-medium text-info">
              {tc("seeAll")}
            </Link>
          }
        >
          {t("recent.title")}
        </SectionTitle>
        <Card className="overflow-hidden">
          {h.recent.length ? (
            <TransactionList items={h.recent} />
          ) : (
            <EmptyState compact title={t("recent.emptyTitle")} message={h.productCount === 0 ? t("recent.emptyNoProducts") : t("recent.empty")} />
          )}
        </Card>

        <QuickActions mobileOnly />
      </div>
    </>
  );
}
