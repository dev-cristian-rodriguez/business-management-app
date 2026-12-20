import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ProductThumb } from "@/components/product-thumb";
import { SearchInput } from "@/components/search-input";
import { TransactionList } from "@/components/transaction-list";
import { Avatar, Card, FlowHeader, SectionTitle } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/empty-state";
import { getFmt } from "@/i18n/server";
import { requirePage } from "@/server/auth";
import { search } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("search");
  return { title: t("title") };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const { business } = await requirePage();
  const [r, t, tc, fmt] = await Promise.all([search(business.id, q), getTranslations("search"), getTranslations("common"), getFmt()]);
  const empty = q && !r.clients.length && !r.suppliers.length && !r.products.length && !r.transactions.length;
  return (
    <>
      <FlowHeader title={t("title")} back="/" />
      <div className="px-4 pt-4 md:px-0">
        <SearchInput initial={q} />
        {!q ? <EmptyState compact title={t("emptyTitle")} message={t("emptyMessage")} /> : null}
        {empty ? <EmptyState compact title={tc("noResults")} message={t("noMatches", { q })} /> : null}
        {r.products.length ? (
          <>
            <SectionTitle>{t("sections.products")}</SectionTitle>
            <Card className="divide-y divide-line overflow-hidden">
              {r.products.map((p) => (
                <Link key={p.id} href={`/inventario?q=${encodeURIComponent(p.name)}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface/70">
                  <ProductThumb imageId={p.imageId} name={p.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                  <span className="text-sm text-muted">{p.trackStock ? t("inStock", { qty: fmt.qty(p.stockQty) }) : t("service")}</span>
                  <span className="font-semibold tnum">{fmt.cop(p.salePrice)}</span>
                </Link>
              ))}
            </Card>
          </>
        ) : null}
        {[
          { key: "clients", title: t("sections.clients"), rows: r.clients, base: "/clientes" },
          { key: "suppliers", title: t("sections.suppliers"), rows: r.suppliers, base: "/proveedores" },
        ].map((g) =>
          g.rows.length ? (
            <div key={g.key}>
              <SectionTitle>{g.title}</SectionTitle>
              <Card className="divide-y divide-line overflow-hidden">
                {g.rows.map((c) => (
                  <Link key={c.id} href={`${g.base}/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface/70">
                    <Avatar name={c.name} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{c.name}</span>
                      {c.phone ? <span className="block text-xs text-muted">{c.phone}</span> : null}
                    </span>
                    <ChevronRight size={18} className="text-subtle" />
                  </Link>
                ))}
              </Card>
            </div>
          ) : null,
        )}
        {r.transactions.length ? (
          <>
            <SectionTitle>{t("sections.transactions")}</SectionTitle>
            <Card className="overflow-hidden">
              <TransactionList items={r.transactions} />
            </Card>
          </>
        ) : null}
      </div>
    </>
  );
}
