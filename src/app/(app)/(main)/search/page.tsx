import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ProductThumb } from "@/components/productThumb";
import { SearchInput } from "@/components/searchInput";
import {
  TransactionList,
  TransactionTable,
} from "@/components/transactionList";
import {
  Avatar,
  Card,
  CountBadge,
  FlowHeader,
  SectionTitle,
} from "@/components/ui/core";
import { Table, TableCard, Td, Th, THead, Tr } from "@/components/ui/table";
import { EmptyState } from "@/components/ui/emptyState";
import { getFmt } from "@/i18n/server";
import { requirePage } from "@/server/auth";
import { search } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("search");
  return { title: t("title") };
}

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const { business } = await requirePage();
  const [r, t, tc, fmt] = await Promise.all([
    search(business.id, q),
    getTranslations("search"),
    getTranslations("common"),
    getFmt(),
  ]);
  const empty =
    q &&
    !r.clients.length &&
    !r.suppliers.length &&
    !r.products.length &&
    !r.transactions.length;
  return (
    <>
      <FlowHeader title={t("title")} back="/" />
      <div className="px-4 pt-4 md:px-0 md:pt-6">
        <div className="md:max-w-2xl">
          <SearchInput initial={q} />
        </div>
        {!q ? (
          <EmptyState
            compact
            title={t("emptyTitle")}
            message={t("emptyMessage")}
          />
        ) : null}
        {empty ? (
          <EmptyState
            compact
            title={tc("noResults")}
            message={t("noMatches", { q })}
          />
        ) : null}
        {/* Mobile: stacked sections. Desktop: products and transactions as tables, contacts beside them. */}
        <div className="md:mt-6 md:grid md:grid-cols-2 md:items-start md:gap-5 xl:grid-cols-3">
          {r.products.length ? (
            <section className="md:col-span-2 xl:col-span-2">
              <div className="md:hidden">
                <SectionTitle>{t("sections.products")}</SectionTitle>
              </div>
              <Card className="divide-y divide-line overflow-hidden md:hidden">
                {r.products.map((p) => (
                  <Link
                    key={p.id}
                    href={`/inventory?q=${encodeURIComponent(p.name)}`}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-surface/70"
                  >
                    <ProductThumb imageId={p.imageId} icon={p.icon} name={p.name} size="sm" />
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {p.name}
                    </span>
                    <span className="text-sm text-muted">
                      {p.trackStock
                        ? t("inStock", { qty: fmt.qty(p.stockQty) })
                        : t("service")}
                    </span>
                    <span className="font-semibold tnum">
                      {fmt.cop(p.salePrice)}
                    </span>
                  </Link>
                ))}
              </Card>
              <TableCard
                className="hidden md:block"
                title={t("sections.products")}
                actions={<CountBadge n={r.products.length} tone="neutral" />}
              >
                <Table>
                  <THead>
                    <Th>{t("col.product")}</Th>
                    <Th align="right">{t("col.stock")}</Th>
                    <Th align="right">{t("col.price")}</Th>
                  </THead>
                  <tbody>
                    {r.products.map((p) => (
                      <Tr
                        key={p.id}
                        href={`/inventory?q=${encodeURIComponent(p.name)}`}
                        label={p.name}
                      >
                        <Td>
                          <div className="flex min-w-0 items-center gap-3">
                            <ProductThumb
                              imageId={p.imageId}
                              icon={p.icon}
                              name={p.name}
                              size="sm"
                            />
                            <span className="truncate font-medium">
                              {p.name}
                            </span>
                          </div>
                        </Td>
                        <Td
                          align="right"
                          className="whitespace-nowrap text-muted tnum"
                        >
                          {p.trackStock
                            ? t("inStock", { qty: fmt.qty(p.stockQty) })
                            : t("service")}
                        </Td>
                        <Td
                          align="right"
                          className="whitespace-nowrap font-semibold tnum"
                        >
                          {fmt.cop(p.salePrice)}
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableCard>
            </section>
          ) : null}
          {[
            {
              key: "clients",
              title: t("sections.clients"),
              rows: r.clients,
              base: "/clients",
            },
            {
              key: "suppliers",
              title: t("sections.suppliers"),
              rows: r.suppliers,
              base: "/suppliers",
            },
          ].map((g) =>
            g.rows.length ? (
              <section key={g.key}>
                <div className="md:hidden">
                  <SectionTitle>{g.title}</SectionTitle>
                </div>
                <Card className="divide-y divide-line overflow-hidden">
                  <div className="hidden items-center justify-between px-5 py-3.5 md:flex">
                    <h2 className="text-[15px] font-semibold">{g.title}</h2>
                    <CountBadge n={g.rows.length} tone="neutral" />
                  </div>
                  {g.rows.map((c) => (
                    <Link
                      key={c.id}
                      href={`${g.base}/${c.id}`}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-surface/70 md:px-5"
                    >
                      <Avatar name={c.name} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">
                          {c.name}
                        </span>
                        {c.phone ? (
                          <span className="block text-xs text-muted">
                            {c.phone}
                          </span>
                        ) : null}
                      </span>
                      <ChevronRight size={18} className="text-subtle" />
                    </Link>
                  ))}
                </Card>
              </section>
            ) : null,
          )}
          {r.transactions.length ? (
            <section className="md:col-span-2 xl:col-span-3">
              <div className="md:hidden">
                <SectionTitle>{t("sections.transactions")}</SectionTitle>
              </div>
              <Card className="overflow-hidden md:hidden">
                <TransactionList items={r.transactions} />
              </Card>
              <TableCard
                className="hidden md:block"
                title={t("sections.transactions")}
                actions={
                  <CountBadge n={r.transactions.length} tone="neutral" />
                }
              >
                <TransactionTable items={r.transactions} />
              </TableCard>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
