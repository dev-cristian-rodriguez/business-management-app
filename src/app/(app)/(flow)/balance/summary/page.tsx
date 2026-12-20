import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Card, cn, FlowHeader, SectionTitle } from "@/components/ui/core";
import { CategoryIcon, MethodIcon } from "@/components/ui/icons";
import { getFmt } from "@/i18n/server";
import { UNITS } from "@/lib/catalog";
import { periodTitle, resolvePeriod } from "@/lib/period";
import { requirePage } from "@/server/auth";
import { getBalanceReport, getBalanceTotals } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("balance");
  return { title: t("summary.metaTitle") };
}

function Bar({ value, max, tone }: { value: number; max: number; tone: "income" | "expense" | "ink" }) {
  return (
    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface">
      <div className={cn("h-full rounded-full", tone === "income" ? "bg-income" : tone === "expense" ? "bg-expense" : "bg-ink")} style={{ width: `${max ? Math.max(2, (value / max) * 100) : 0}%` }} />
    </div>
  );
}

export default async function BalanceReportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { business } = await requirePage();
  const [t, tc, fmt] = await Promise.all([getTranslations("balance"), getTranslations("catalog"), getFmt()]);
  const unitShort = (u: string) => ((UNITS as readonly string[]).includes(u) ? tc(`unitShort.${u}`) : "");
  const { period, from, to } = resolvePeriod(sp);
  const [b, r] = await Promise.all([getBalanceTotals(business.id, from, to), getBalanceReport(business.id, from, to)]);
  const back = `/balance?${new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))).toString()}`;
  const maxM = Math.max(0, ...r.byMethod.map((m) => m.amount));
  const maxC = Math.max(0, ...r.byCategory.map((m) => m.amount));
  const maxP = Math.max(0, ...r.topProducts.map((m) => m.revenue));
  const margin = r.salesTotal ? Math.round((r.grossProfit / r.salesTotal) * 100) : 0;

  return (
    <>
      <FlowHeader title={t(periodTitle(period))} back={back} />
      <div className="px-4 pb-8 pt-4 md:px-0">
        <p className="mb-3 text-sm text-muted">
          {t("period.range", { from: fmt.date(from), to: fmt.date(to) })}
        </p>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: t("balance"), value: fmt.cop(b.balance), cls: b.balance < 0 ? "text-expense" : "text-income" },
            { label: t("income"), value: fmt.cop(b.totalIncome), cls: "" },
            { label: t("expense"), value: fmt.cop(b.totalExpense), cls: "" },
            { label: t("summary.salesProfit"), value: fmt.cop(r.grossProfit), cls: "", hint: t("summary.margin", { margin }) },
          ].map((k) => (
            <Card key={k.label} className="p-4">
              <p className="text-[13px] font-medium text-muted">{k.label}</p>
              <p className={cn("mt-1 text-[20px] font-bold tnum", k.cls)}>{k.value}</p>
              {k.hint ? <p className="text-xs text-subtle">{k.hint}</p> : null}
            </Card>
          ))}
        </div>

        <div className="grid gap-x-6 md:grid-cols-2">
          <div>
            <SectionTitle>{t("summary.byMethod")}</SectionTitle>
            <Card className="divide-y divide-line">
              {r.byMethod.length === 0 ? <p className="p-5 text-sm text-muted">{t("summary.noMethod")}</p> : null}
              {r.byMethod.map((m) => (
                <div key={m.method} className="flex items-center gap-3 p-4">
                  <span className="text-ink-soft">
                    <MethodIcon method={m.method} size={24} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between text-[15px]">
                      <span className="font-medium">{tc(`method.${m.method}`)}</span>
                      <span className="font-semibold tnum">{fmt.cop(m.amount)}</span>
                    </div>
                    <Bar value={m.amount} max={maxM} tone="income" />
                  </div>
                </div>
              ))}
            </Card>
          </div>
          <div>
            <SectionTitle>{t("summary.byCategory")}</SectionTitle>
            <Card className="divide-y divide-line">
              {r.byCategory.length === 0 ? <p className="p-5 text-sm text-muted">{t("summary.noCategory")}</p> : null}
              {r.byCategory.map((c) => (
                <div key={c.name} className="flex items-center gap-3 p-4">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-expense-soft text-expense">
                    <CategoryIcon icon={c.icon} size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-2 text-[15px]">
                      <span className="truncate font-medium">{c.name}</span>
                      <span className="font-semibold tnum">{fmt.cop(c.amount)}</span>
                    </div>
                    <Bar value={c.amount} max={maxC} tone="expense" />
                  </div>
                </div>
              ))}
            </Card>
          </div>
        </div>

        <SectionTitle>{t("summary.topProducts")}</SectionTitle>
        <Card className="divide-y divide-line">
          {r.topProducts.length === 0 ? <p className="p-5 text-sm text-muted">{t("summary.noProducts")}</p> : null}
          {r.topProducts.map((p, i) => (
            <div key={p.name} className="flex items-center gap-3 p-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-surface text-sm font-bold text-muted">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="flex justify-between gap-2 text-[15px]">
                  <span className="truncate font-medium">{p.name}</span>
                  <span className="font-semibold tnum">{fmt.cop(p.revenue)}</span>
                </div>
                <p className="text-xs text-muted">
                  {t("summary.productLine", { qty: fmt.qty(p.qty), unit: unitShort(p.unit), profit: fmt.cop(p.revenue - p.cost) })}
                </p>
                <Bar value={p.revenue} max={maxP} tone="ink" />
              </div>
            </div>
          ))}
        </Card>
        <p className="mt-4 text-xs text-subtle">
          {t("summary.footnote")}
        </p>
      </div>
    </>
  );
}
