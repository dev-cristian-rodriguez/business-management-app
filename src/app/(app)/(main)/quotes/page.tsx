import { ChevronRight, FileText, Plus, ShoppingCart, TrendingUp } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { MainHeader } from "@/components/shell/mainHeader";
import { Badge, ButtonLink, Card } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/emptyState";
import { StatCard } from "@/components/ui/stat";
import { Table, TableCard, Td, Th, THead, Tr } from "@/components/ui/table";
import { getFmt } from "@/i18n/server";
import { requirePage } from "@/server/auth";
import { getQuotes, QUOTES_PAGE } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("quotes");
  return { title: t("meta.title") };
}

export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ limit?: string }> }) {
  const sp = await searchParams;
  const limit = Math.min(2000, Math.max(QUOTES_PAGE, Number(sp.limit) || QUOTES_PAGE));
  const { business } = await requirePage();
  const [{ quotes, hasMore }, t, tc, fmt] = await Promise.all([getQuotes(business.id, limit), getTranslations("quotes"), getTranslations("common"), getFmt()]);
  const open = quotes.filter((q) => q.status === "OPEN");
  const converted = quotes.length - open.length;
  const openValue = open.reduce((s, q) => s + q.total, 0);
  const rate = quotes.length ? Math.round((converted / quotes.length) * 100) : 0;
  return (
    <>
      <MainHeader
        title={t("list.title")}
        subtitle={t("list.subtitle")}
        desktopActions={
          <ButtonLink href="/quotes/new" size="sm" variant="brand" className="h-10">
            <Plus size={16} /> {t("list.newQuote")}
          </ButtonLink>
        }
      />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        {quotes.length ? (
          <div className="mb-5 hidden gap-4 md:grid md:grid-cols-3">
            <StatCard label={t("kpi.open")} value={fmt.cop(openValue)} icon={FileText} tone="info" hint={t("kpi.openHint", { count: open.length })} />
            <StatCard label={t("kpi.converted")} value={fmt.group(converted)} icon={ShoppingCart} tone="income" hint={t("kpi.recent", { count: quotes.length })} />
            <StatCard label={t("kpi.rate")} value={`${rate}%`} icon={TrendingUp} tone="violet" hint={t("kpi.rateHint")} />
          </div>
        ) : null}
        <Card className="overflow-hidden md:hidden">
          {quotes.length === 0 ? (
            <EmptyState title={t("list.emptyTitle")} message={t("list.emptyBody")} />
          ) : (
            <ul className="divide-y divide-line/70">
              {quotes.map((q) => (
                <li key={q.id}>
                  <Link href={`/quotes/${q.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-surface/70">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-info-soft text-info">
                      <FileText size={19} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-semibold">
                        {t("list.item", { number: q.number })}
                        {q.client ? <span className="font-normal text-muted"> · {q.client.name}</span> : null}
                      </p>
                      <p className="text-sm text-muted">
                        {fmt.date(q.createdAt)} · {t("list.products", { count: q._count.items, qty: fmt.group(q._count.items) })}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold tnum">{fmt.cop(q.total)}</p>
                      <Badge tone={q.status === "CONVERTED" ? "income" : "info"}>{q.status === "CONVERTED" ? t("status.converted") : t("status.open")}</Badge>
                    </div>
                    <ChevronRight size={18} className="text-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <div className="hidden md:block">
          {quotes.length === 0 ? (
            <Card>
              <EmptyState
                title={t("list.emptyTitle")}
                message={t("list.emptyBody")}
                action={
                  <ButtonLink href="/quotes/new" size="sm" variant="brand">
                    <Plus size={16} /> {t("list.newQuote")}
                  </ButtonLink>
                }
              />
            </Card>
          ) : (
            <TableCard>
              <Table>
                <THead sticky>
                  <Th>{t("table.quote")}</Th>
                  <Th>{t("table.customer")}</Th>
                  <Th>{t("table.date")}</Th>
                  <Th>{t("table.validUntil")}</Th>
                  <Th align="right">{t("table.items")}</Th>
                  <Th>{t("table.status")}</Th>
                  <Th align="right">{t("table.total")}</Th>
                </THead>
                <tbody>
                  {quotes.map((q) => (
                    <Tr key={q.id} href={`/quotes/${q.id}`} label={t("list.item", { number: q.number })}>
                      <Td>
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-info-soft text-info">
                            <FileText size={16} />
                          </span>
                          <span className="font-semibold tnum">#{q.number}</span>
                        </div>
                      </Td>
                      <Td className="max-w-[240px] truncate">{q.client?.name ?? <span className="text-subtle">{t("detail.noClient")}</span>}</Td>
                      <Td className="whitespace-nowrap text-muted tnum">{fmt.date(q.createdAt)}</Td>
                      <Td className="whitespace-nowrap text-muted tnum">{q.validUntil ? fmt.date(q.validUntil) : "—"}</Td>
                      <Td align="right" className="text-muted tnum">
                        {fmt.group(q._count.items)}
                      </Td>
                      <Td>
                        <Badge tone={q.status === "CONVERTED" ? "income" : "info"}>{q.status === "CONVERTED" ? t("status.converted") : t("status.open")}</Badge>
                      </Td>
                      <Td align="right" className="whitespace-nowrap font-semibold tnum">
                        {fmt.cop(q.total)}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
            </TableCard>
          )}
        </div>
        {hasMore ? (
          <div className="mt-4 flex justify-center">
            <Link
              href={`/quotes?limit=${limit + QUOTES_PAGE}`}
              scroll={false}
              replace
              className="rounded-xl border border-line-strong bg-card px-5 py-2.5 text-sm font-semibold transition hover:bg-surface"
            >
              {tc("seeMore")}
            </Link>
          </div>
        ) : null}
        <div className="sticky bottom-[76px] z-20 mt-auto pt-4 md:hidden">
          <ButtonLink href="/quotes/new" size="lg" className="w-full shadow-float">
            <Plus size={20} /> {t("list.newQuote")}
          </ButtonLink>
        </div>
      </div>
    </>
  );
}
