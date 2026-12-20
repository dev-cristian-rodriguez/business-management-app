import { ChevronRight, FileText, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { MainHeader } from "@/components/shell/main-header";
import { Badge, ButtonLink, Card } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/empty-state";
import { formatCOP, formatDate } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { getQuotes } from "@/server/queries";

export const metadata: Metadata = { title: "Cotizaciones" };

export default async function QuotesPage() {
  const { business } = await requirePage();
  const quotes = await getQuotes(business.id);
  return (
    <>
      <MainHeader
        title="Cotizaciones"
        actions={
          <ButtonLink href="/cotizaciones/nueva" size="sm" variant="primary" className="hidden md:inline-flex">
            <Plus size={16} /> Nueva cotización
          </ButtonLink>
        }
      />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <Card className="overflow-hidden">
          {quotes.length === 0 ? (
            <EmptyState title="Aún no tienes cotizaciones" message="Crea cotizaciones con tus productos, compártelas por WhatsApp y conviértelas en venta con un toque." />
          ) : (
            <ul className="divide-y divide-line/70">
              {quotes.map((q) => (
                <li key={q.id}>
                  <Link href={`/cotizaciones/${q.id}`} className="flex items-center gap-3 px-4 py-3.5 transition hover:bg-surface/70">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-info-soft text-info">
                      <FileText size={19} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-semibold">
                        Cotización #{q.number}
                        {q.client ? <span className="font-normal text-muted"> · {q.client.name}</span> : null}
                      </p>
                      <p className="text-sm text-muted">
                        {formatDate(q.createdAt)} · {q._count.items} {q._count.items === 1 ? "producto" : "productos"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold tnum">{formatCOP(q.total)}</p>
                      <Badge tone={q.status === "CONVERTED" ? "income" : "info"}>{q.status === "CONVERTED" ? "Vendida" : "Abierta"}</Badge>
                    </div>
                    <ChevronRight size={18} className="text-subtle" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <div className="sticky bottom-[76px] z-20 mt-auto pt-4 md:hidden">
          <ButtonLink href="/cotizaciones/nueva" size="lg" className="w-full shadow-float">
            <Plus size={20} /> Nueva cotización
          </ButtonLink>
        </div>
      </div>
    </>
  );
}
