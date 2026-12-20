import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProductThumb } from "@/components/product-thumb";
import { SearchInput } from "@/components/search-input";
import { TransactionList } from "@/components/transaction-list";
import { Avatar, Card, FlowHeader, SectionTitle } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/empty-state";
import { formatCOP, formatQty } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { search } from "@/server/queries";

export const metadata: Metadata = { title: "Buscar" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const { business } = await requirePage();
  const r = await search(business.id, q);
  const empty = q && !r.clients.length && !r.suppliers.length && !r.products.length && !r.transactions.length;
  return (
    <>
      <FlowHeader title="Buscar" back="/" />
      <div className="px-4 pt-4 md:px-0">
        <SearchInput initial={q} />
        {!q ? <EmptyState compact title="Busca en todo tu negocio" message="Clientes, proveedores, productos o ventas (también por número, ej. #14)." /> : null}
        {empty ? <EmptyState compact title="Sin resultados" message={`No encontramos nada con “${q}”.`} /> : null}
        {r.products.length ? (
          <>
            <SectionTitle>Productos</SectionTitle>
            <Card className="divide-y divide-line overflow-hidden">
              {r.products.map((p) => (
                <Link key={p.id} href={`/inventario?q=${encodeURIComponent(p.name)}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface/70">
                  <ProductThumb imageId={p.imageId} name={p.name} size="sm" />
                  <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                  <span className="text-sm text-muted">{p.trackStock ? `${formatQty(p.stockQty)} disp.` : "Servicio"}</span>
                  <span className="font-semibold tnum">{formatCOP(p.salePrice)}</span>
                </Link>
              ))}
            </Card>
          </>
        ) : null}
        {[
          { title: "Clientes", rows: r.clients, base: "/clientes" },
          { title: "Proveedores", rows: r.suppliers, base: "/proveedores" },
        ].map((g) =>
          g.rows.length ? (
            <div key={g.title}>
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
            <SectionTitle>Transacciones</SectionTitle>
            <Card className="overflow-hidden">
              <TransactionList items={r.transactions} />
            </Card>
          </>
        ) : null}
      </div>
    </>
  );
}
