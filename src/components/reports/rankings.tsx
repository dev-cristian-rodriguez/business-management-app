import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { getFmt } from "@/i18n/server";
import type { ProductProfit, TopCustomer } from "@/server/queries/reports";
import { Avatar, cn } from "../ui/core";
import { EmptyState } from "../ui/emptyState";
import { Table, Td, Th, THead, Tr } from "../ui/table";
import { ReportCard } from "./reportCard";

function Rank({ n }: { n: number }) {
  return <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-bold tnum", n === 1 ? "bg-brand text-ink" : "bg-surface text-muted")}>{n}</span>;
}

/** Top 10 products by units and by revenue, side by side on desktop. */
export async function BestSellers({ byUnits, byRevenue }: { byUnits: ProductProfit[]; byRevenue: ProductProfit[] }) {
  const [t, tc, fmt] = await Promise.all([getTranslations("reports"), getTranslations("catalog"), getFmt()]);
  const list = (rows: ProductProfit[], value: (r: ProductProfit) => string, share: (r: ProductProfit) => number) => (
    <ol className="divide-y divide-line/70">
      {rows.map((r, i) => (
        <li key={r.key} className="flex items-center gap-3 px-5 py-2.5">
          <Rank n={i + 1} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-semibold">{r.name}</p>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
              <div className="h-full rounded-full bg-brand-strong" style={{ width: `${Math.max(3, Math.round(share(r) * 100))}%` }} />
            </div>
          </div>
          <span className="shrink-0 text-[15px] font-bold tnum">{value(r)}</span>
        </li>
      ))}
    </ol>
  );
  const maxUnits = Math.max(1, ...byUnits.map((r) => r.units));
  const maxRevenue = Math.max(1, ...byRevenue.map((r) => r.revenue));
  return (
    <ReportCard title={t("best.title")} subtitle={t("best.subtitle")}>
      {byUnits.length === 0 ? (
        <EmptyState compact title={t("products.emptyTitle")} />
      ) : (
        <div className="grid md:grid-cols-2 md:divide-x md:divide-line">
          <section>
            <h3 className="bg-surface/70 px-5 py-2 text-[12px] font-semibold uppercase tracking-wide text-muted">{t("best.byUnits")}</h3>
            {list(byUnits, (r) => `${fmt.qty(r.units)} ${tc(`unitShort.${r.unit}`)}`, (r) => r.units / maxUnits)}
          </section>
          <section className="border-t border-line md:border-t-0">
            <h3 className="bg-surface/70 px-5 py-2 text-[12px] font-semibold uppercase tracking-wide text-muted">{t("best.byRevenue")}</h3>
            {list(byRevenue, (r) => fmt.cop(r.revenue), (r) => r.revenue / maxRevenue)}
          </section>
        </div>
      )}
    </ReportCard>
  );
}

/** Customers who bought the most in the period, with what they still owe. */
export async function TopCustomers({ rows }: { rows: TopCustomer[] }) {
  const [t, fmt] = await Promise.all([getTranslations("reports"), getFmt()]);
  return (
    <ReportCard title={t("customers.title")} subtitle={t("customers.subtitle")}>
      {rows.length === 0 ? (
        <EmptyState compact title={t("customers.emptyTitle")} message={t("customers.emptyMessage")} />
      ) : (
        <>
        <div className="thin-scrollbar hidden overflow-x-auto md:block">
          <Table>
            <THead>
              <Th className="w-14">{t("desktop.rankCol")}</Th>
              <Th>{t("desktop.customerCol")}</Th>
              <Th align="right">{t("desktop.revenueCol")}</Th>
              <Th align="right">{t("desktop.debtCol")}</Th>
            </THead>
            <tbody>
              {rows.map((c, i) => (
                <Tr key={c.id} href={`/clients/${c.id}`} label={c.name}>
                  <Td>
                    <Rank n={i + 1} />
                  </Td>
                  <Td>
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={c.name} size="sm" />
                      <span className="min-w-0">
                        <span className="block max-w-[200px] truncate font-semibold">{c.name}</span>
                        <span className="block text-xs text-muted">{t("products.salesCount", { count: c.sales })}</span>
                      </span>
                    </span>
                  </Td>
                  <Td align="right" className="whitespace-nowrap font-semibold tnum">{fmt.cop(c.revenue)}</Td>
                  <Td align="right" className={cn("whitespace-nowrap tnum", c.openDebt > 0 ? "font-semibold text-expense" : "text-subtle")}>{c.openDebt > 0 ? fmt.cop(c.openDebt) : "—"}</Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </div>
        <ol className="divide-y divide-line/70 md:hidden">
          {rows.map((c, i) => (
            <li key={c.id}>
              <Link href={`/clients/${c.id}`} className="flex items-center gap-3 px-5 py-3 transition hover:bg-surface/60">
                <Rank n={i + 1} />
                <Avatar name={c.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-semibold">{c.name}</p>
                  <p className="text-xs text-muted">{t("products.salesCount", { count: c.sales })}</p>
                </div>
                <div className="text-right">
                  <p className="text-[15px] font-bold tnum">{fmt.cop(c.revenue)}</p>
                  {c.openDebt > 0 ? <p className="text-xs font-semibold text-expense tnum">{t("customers.owes", { amount: fmt.cop(c.openDebt) })}</p> : <p className="text-xs text-income">{t("customers.noDebt")}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ol>
        </>
      )}
    </ReportCard>
  );
}
