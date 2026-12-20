import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuoteActions } from "@/components/quoteActions";
import { Badge, FlowHeader } from "@/components/ui/core";
import { getFmt } from "@/i18n/server";
import { requirePage } from "@/server/auth";
import { getQuote } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("quotes");
  return { title: t("meta.quote") };
}

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { business } = await requirePage();
  const q = await getQuote(business.id, id);
  if (!q) notFound();
  const [t, tc, tCommon, fmt] = await Promise.all([getTranslations("quotes"), getTranslations("catalog"), getTranslations("common"), getFmt()]);
  const text = [
    `*${business.name}*`,
    t("share.header", { number: q.number, date: fmt.date(q.createdAt) }),
    q.client ? t("share.for", { name: q.client.name }) : "",
    "",
    ...q.items.map((i) => `• ${fmt.qty(i.quantity)} ${tc(`unitShort.${i.unit}`)} ${i.name} — ${fmt.cop(i.subtotal)}`),
    "",
    q.discount ? t("share.discount", { amount: fmt.cop(q.discount) }) : "",
    t("share.total", { amount: fmt.cop(q.total) }),
    q.validUntil ? t("share.validUntil", { date: fmt.date(q.validUntil) }) : "",
    q.notes ?? "",
  ]
    .filter(Boolean)
    .join("\n");
  const phone = q.client?.phone?.replace(/\D/g, "");
  const wa = `https://wa.me/${phone ? (phone.length === 10 ? `57${phone}` : phone) : ""}?text=${encodeURIComponent(text)}`;

  return (
    <>
      <FlowHeader title={t("detail.title", { number: q.number })} back="/quotes" />
      <div className="px-4 pb-8 pt-4 md:px-0 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start lg:gap-6">
        <article className="rounded-2xl border border-line bg-card p-6 shadow-card print:border-0 print:shadow-none">
          <header className="flex items-start justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="text-xl font-bold">{business.name}</p>
              <p className="text-sm text-muted">{[business.taxId && t("detail.taxId", { id: business.taxId }), business.phone, business.address].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold uppercase tracking-wider text-muted">{t("detail.label")}</p>
              <p className="text-2xl font-bold">#{q.number}</p>
              <Badge tone={q.status === "CONVERTED" ? "income" : "info"}>{q.status === "CONVERTED" ? t("status.converted") : t("status.open")}</Badge>
            </div>
          </header>
          <div className="grid grid-cols-2 gap-4 py-5 text-sm">
            <div>
              <p className="text-muted">{t("detail.client")}</p>
              <p className="font-semibold">{q.client?.name ?? t("detail.noClient")}</p>
              {q.client?.phone ? <p className="text-muted">{q.client.phone}</p> : null}
            </div>
            <div className="text-right">
              <p className="text-muted">{tCommon("date")}</p>
              <p className="font-semibold">{fmt.date(q.createdAt)}</p>
              {q.validUntil ? <p className="text-muted">{t("detail.validUntil", { date: fmt.date(q.validUntil) })}</p> : null}
            </div>
          </div>
          <table className="w-full text-[15px]">
            <thead>
              <tr className="border-y border-line text-left text-xs uppercase tracking-wider text-muted">
                <th className="py-2 font-semibold">{t("detail.product")}</th>
                <th className="py-2 text-right font-semibold">{t("detail.qtyShort")}</th>
                <th className="hidden py-2 text-right font-semibold sm:table-cell">{t("detail.price")}</th>
                <th className="py-2 text-right font-semibold">{tCommon("total")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {q.items.map((i) => (
                <tr key={i.id}>
                  <td className="py-2.5 pr-2">{i.name}</td>
                  <td className="py-2.5 text-right tnum">
                    {fmt.qty(i.quantity)} {tc(`unitShort.${i.unit}`)}
                  </td>
                  <td className="hidden py-2.5 text-right tnum sm:table-cell">{fmt.cop(i.unitPrice)}</td>
                  <td className="py-2.5 text-right font-semibold tnum">{fmt.cop(i.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="ml-auto mt-4 max-w-xs space-y-1 text-[15px]">
            {q.discount ? (
              <>
                <p className="flex justify-between text-muted">
                  <span>{tCommon("subtotal")}</span>
                  <span className="tnum">{fmt.cop(q.subtotal)}</span>
                </p>
                <p className="flex justify-between text-muted">
                  <span>{tCommon("discount")}</span>
                  <span className="tnum">-{fmt.cop(q.discount)}</span>
                </p>
              </>
            ) : null}
            <p className="flex justify-between border-t border-line pt-2 text-lg font-bold">
              <span>{tCommon("total")}</span>
              <span className="tnum">{fmt.cop(q.total)}</span>
            </p>
          </div>
          {q.notes ? <p className="mt-5 rounded-xl bg-surface p-4 text-sm text-ink-soft">{q.notes}</p> : null}
          {q.sale ? (
            <p className="mt-4 text-sm print:hidden">
              {t.rich("detail.convertedTo", {
                number: q.sale.number,
                link: (c) => (
                  <Link href={`/transactions/${q.sale!.id}`} className="font-semibold underline">
                    {c}
                  </Link>
                ),
              })}
            </p>
          ) : null}
        </article>
        <aside className="lg:sticky lg:top-24">
          <div className="hidden rounded-2xl border border-line bg-card p-5 shadow-card lg:block print:hidden">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-muted">{tCommon("total")}</p>
              <Badge tone={q.status === "CONVERTED" ? "income" : "info"}>{q.status === "CONVERTED" ? t("status.converted") : t("status.open")}</Badge>
            </div>
            <p className="mt-1 text-[28px] font-bold tracking-tight tnum">{fmt.cop(q.total)}</p>
            <dl className="mt-4 space-y-2.5 border-t border-line pt-4 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{t("detail.client")}</dt>
                <dd className="truncate font-medium">{q.client?.name ?? t("detail.noClient")}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">{t("detail.items")}</dt>
                <dd className="font-medium tnum">{fmt.group(q.items.length)}</dd>
              </div>
              {q.validUntil ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">{t("detail.validLabel")}</dt>
                  <dd className="font-medium tnum">{fmt.date(q.validUntil)}</dd>
                </div>
              ) : null}
              {q.createdBy ? (
                <div className="flex justify-between gap-3">
                  <dt className="text-muted">{t("detail.createdBy")}</dt>
                  <dd className="truncate font-medium">{q.createdBy.name}</dd>
                </div>
              ) : null}
            </dl>
          </div>
          <QuoteActions id={q.id} number={q.number} open={q.status === "OPEN"} whatsapp={wa} />
        </aside>
      </div>
    </>
  );
}
