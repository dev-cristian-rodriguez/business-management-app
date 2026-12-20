import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ArrowDownLeft, ArrowUpRight, Scale, TrendingUp } from "lucide-react";
import { Donut } from "@/components/ui/charts";
import { Card, cn, FlowHeader, SectionTitle } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/emptyState";
import { CategoryIcon, MethodIcon } from "@/components/ui/icons";
import { StatCard } from "@/components/ui/stat";
import { Table, TableCard, Td, Th, THead, Tr } from "@/components/ui/table";
import { getFmt } from "@/i18n/server";
import { UNITS } from "@/lib/catalog";
import { periodTitle, resolvePeriod } from "@/lib/period";
import { requirePage } from "@/server/auth";
import { getBalanceReport, getBalanceTotals, getIncomeByOrigin } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("balance");
  return { title: t("summary.metaTitle") };
}

function Bar({ value, max, tone }: { value: number; max: number; tone: "income" | "expense" | "ink" }) {
  return (
    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface">
      <div className={cn("h-full rounded-full", tone === "income" ? "bg-income" : tone === "expense" ? "bg-expense" : "bg-inverse")} style={{ width: `${max ? Math.max(2, (value / max) * 100) : 0}%` }} />
    </div>
  );
}

export default async function BalanceReportPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { business } = await requirePage();
  const [t, tc, fmt] = await Promise.all([getTranslations("balance"), getTranslations("catalog"), getFmt()]);
  const unitShort = (u: string) => ((UNITS as readonly string[]).includes(u) ? tc(`unitShort.${u}`) : "");
  const { period, from, to } = resolvePeriod(sp);
  const [b, r, origins] = await Promise.all([getBalanceTotals(business.id, from, to), getBalanceReport(business.id, from, to), getIncomeByOrigin(business.id, from, to)]);
  const back = `/balance?${new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))).toString()}`;
  const maxM = Math.max(0, ...r.byMethod.map((m) => m.amount));
  const maxC = Math.max(0, ...r.byCategory.map((m) => m.amount));
  const maxP = Math.max(0, ...r.topProducts.map((m) => m.revenue));
  const margin = r.salesTotal ? Math.round((r.grossProfit / r.salesTotal) * 100) : 0;
  const share = (v: number, total: number) => (total ? `${fmt.qty(Math.round((v / total) * 1000) / 10)}%` : "—");
  const totalMethods = r.byMethod.reduce((a, m) => a + m.amount, 0);
  const totalCats = r.byCategory.reduce((a, c) => a + c.amount, 0);
  const totalProducts = r.topProducts.reduce((a, p) => ({ revenue: a.revenue + p.revenue, profit: a.profit + p.revenue - p.cost }), { revenue: 0, profit: 0 });

  return (
    <>
      <FlowHeader title={t(periodTitle(period))} back={back} />
      {/* Desktop: KPIs, income and expense breakdowns side by side, products table. */}
      <div className="hidden pb-8 pt-2 md:block">
        <p className="mb-5 text-sm text-muted">{t("period.range", { from: fmt.date(from), to: fmt.date(to) })}</p>
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <StatCard label={t("balance")} value={fmt.cop(b.balance)} icon={Scale} tone={b.balance < 0 ? "expense" : "brand"} valueClass={b.balance < 0 ? "text-expense" : "text-income"} />
          <StatCard label={t("income")} value={fmt.cop(b.totalIncome)} icon={ArrowUpRight} tone="income" />
          <StatCard label={t("expense")} value={fmt.cop(b.totalExpense)} icon={ArrowDownLeft} tone="expense" />
          <StatCard label={t("summary.salesProfit")} value={fmt.cop(r.grossProfit)} icon={TrendingUp} tone="info" hint={t("summary.margin", { margin })} />
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <TableCard
            title={
              <div>
                <h2 className="text-[15px] font-semibold">{t("summary.incomeTitle")}</h2>
                <p className="text-sm text-muted">{t("summary.incomeSubtitle")}</p>
              </div>
            }
          >
            {origins.length ? (
              <>
                <div className="border-b border-line p-5">
                  <Donut slices={origins.map((o) => ({ label: t(`origin.${o.origin}`), value: o.amount }))} centerLabel={t("summary.incomeTitle")} size={150} />
                </div>
                <Table>
                  <THead>
                    <Th>{t("summary.col.method")}</Th>
                    <Th align="right">{t("summary.col.amount")}</Th>
                    <Th align="right">{t("summary.col.share")}</Th>
                  </THead>
                  <tbody>
                    {r.byMethod.map((m) => (
                      <Tr key={m.method}>
                        <Td>
                          <span className="flex items-center gap-2.5 font-medium">
                            <span className="text-muted">
                              <MethodIcon method={m.method} size={18} />
                            </span>
                            {tc(`method.${m.method}`)}
                          </span>
                        </Td>
                        <Td align="right" className="font-semibold tnum">{fmt.cop(m.amount)}</Td>
                        <Td align="right" className="text-muted tnum">{share(m.amount, totalMethods)}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </>
            ) : (
              <EmptyState compact title={t("summary.noMethod")} />
            )}
          </TableCard>

          <TableCard
            title={
              <div>
                <h2 className="text-[15px] font-semibold">{t("summary.expenseTitle")}</h2>
                <p className="text-sm text-muted">{t("summary.expenseSubtitle")}</p>
              </div>
            }
          >
            {r.byCategory.length ? (
              <>
                <div className="border-b border-line p-5">
                  <Donut slices={r.byCategory.map((c) => ({ label: c.name, value: c.amount }))} centerLabel={t("summary.expenseTitle")} size={150} />
                </div>
                <Table>
                  <THead>
                    <Th>{t("summary.col.category")}</Th>
                    <Th align="right">{t("summary.col.amount")}</Th>
                    <Th align="right">{t("summary.col.share")}</Th>
                  </THead>
                  <tbody>
                    {r.byCategory.map((c) => (
                      <Tr key={c.name}>
                        <Td>
                          <span className="flex items-center gap-2.5 font-medium">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-expense-soft text-expense">
                              <CategoryIcon icon={c.icon} size={14} />
                            </span>
                            <span className="truncate">{c.name}</span>
                          </span>
                        </Td>
                        <Td align="right" className="font-semibold tnum">{fmt.cop(c.amount)}</Td>
                        <Td align="right" className="text-muted tnum">{share(c.amount, totalCats)}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </>
            ) : (
              <EmptyState compact title={t("summary.noCategory")} />
            )}
          </TableCard>
        </div>

        <TableCard
          className="mt-5"
          title={t("summary.topProducts")}
        >
          {r.topProducts.length ? (
            <Table>
              <THead>
                <Th className="w-12">#</Th>
                <Th>{t("summary.col.product")}</Th>
                <Th align="right">{t("summary.col.qty")}</Th>
                <Th align="right">{t("summary.col.revenue")}</Th>
                <Th align="right">{t("summary.col.profit")}</Th>
                <Th align="right">{t("summary.col.margin")}</Th>
              </THead>
              <tbody>
                {r.topProducts.map((p, i) => {
                  const profit = p.revenue - p.cost;
                  return (
                    <Tr key={p.name}>
                      <Td className="text-muted tnum">{i + 1}</Td>
                      <Td className="max-w-[320px] truncate font-medium">{p.name}</Td>
                      <Td align="right" className="whitespace-nowrap tnum">
                        {fmt.qty(p.qty)} <span className="text-subtle">{unitShort(p.unit)}</span>
                      </Td>
                      <Td align="right" className="font-semibold tnum">{fmt.cop(p.revenue)}</Td>
                      <Td align="right" className={cn("font-semibold tnum", profit < 0 ? "text-expense" : "text-income")}>{fmt.cop(profit)}</Td>
                      <Td align="right" className="text-muted tnum">{share(profit, p.revenue)}</Td>
                    </Tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-line bg-surface/50 font-bold">
                  <Td />
                  <Td>{t("summary.total")}</Td>
                  <Td />
                  <Td align="right" className="tnum">{fmt.cop(totalProducts.revenue)}</Td>
                  <Td align="right" className={cn("tnum", totalProducts.profit < 0 ? "text-expense" : "text-income")}>{fmt.cop(totalProducts.profit)}</Td>
                  <Td align="right" className="text-muted tnum">{share(totalProducts.profit, totalProducts.revenue)}</Td>
                </tr>
              </tfoot>
            </Table>
          ) : (
            <EmptyState compact title={t("summary.noProducts")} />
          )}
        </TableCard>
        <p className="mt-4 text-xs text-subtle">{t("summary.footnote")}</p>
      </div>

      {/* Mobile (unchanged). */}
      <div className="px-4 pb-8 pt-4 md:hidden">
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
