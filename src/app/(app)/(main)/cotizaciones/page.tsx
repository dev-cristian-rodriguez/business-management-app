import { ChevronRight, FileText, Plus } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { MainHeader } from "@/components/shell/main-header";
import { Badge, ButtonLink, Card } from "@/components/ui/core";
import { EmptyState } from "@/components/ui/empty-state";
import { getFmt } from "@/i18n/server";
import { requirePage } from "@/server/auth";
import { getQuotes } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("quotes");
  return { title: t("meta.title") };
}

export default async function QuotesPage() {
  const { business } = await requirePage();
  const [quotes, t, fmt] = await Promise.all([getQuotes(business.id), getTranslations("quotes"), getFmt()]);
  return (
    <>
      <MainHeader
        title={t("list.title")}
        actions={
          <ButtonLink href="/cotizaciones/nueva" size="sm" variant="primary" className="hidden md:inline-flex">
            <Plus size={16} /> {t("list.newQuote")}
          </ButtonLink>
        }
      />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <Card className="overflow-hidden">
          {quotes.length === 0 ? (
            <EmptyState title={t("list.emptyTitle")} message={t("list.emptyBody")} />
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
        <div className="sticky bottom-[76px] z-20 mt-auto pt-4 md:hidden">
          <ButtonLink href="/cotizaciones/nueva" size="lg" className="w-full shadow-float">
            <Plus size={20} /> {t("list.newQuote")}
          </ButtonLink>
        </div>
      </div>
    </>
  );
}
