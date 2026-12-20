import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { QuoteActions } from "@/components/quote-actions";
import { Badge, FlowHeader } from "@/components/ui/core";
import { UNIT_LABEL } from "@/lib/catalog";
import { formatCOP, formatDate, formatQty } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { getQuote } from "@/server/queries";

export const metadata: Metadata = { title: "Cotización" };

export default async function QuotePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { business } = await requirePage();
  const q = await getQuote(business.id, id);
  if (!q) notFound();
  const text = [
    `*${business.name}*`,
    `Cotización #${q.number} · ${formatDate(q.createdAt)}`,
    q.client ? `Para: ${q.client.name}` : "",
    "",
    ...q.items.map((i) => `• ${formatQty(i.quantity)} ${UNIT_LABEL[i.unit].short} ${i.name} — ${formatCOP(i.subtotal)}`),
    "",
    q.discount ? `Descuento: -${formatCOP(q.discount)}` : "",
    `*Total: ${formatCOP(q.total)}*`,
    q.validUntil ? `Válida hasta: ${formatDate(q.validUntil)}` : "",
    q.notes ?? "",
  ]
    .filter(Boolean)
    .join("\n");
  const phone = q.client?.phone?.replace(/\D/g, "");
  const wa = `https://wa.me/${phone ? (phone.length === 10 ? `57${phone}` : phone) : ""}?text=${encodeURIComponent(text)}`;

  return (
    <>
      <FlowHeader title={`Cotización #${q.number}`} back="/cotizaciones" />
      <div className="px-4 pb-8 pt-4 md:px-0">
        <article className="rounded-2xl border border-line bg-white p-6 shadow-card print:border-0 print:shadow-none">
          <header className="flex items-start justify-between gap-4 border-b border-line pb-5">
            <div>
              <p className="text-xl font-bold">{business.name}</p>
              <p className="text-sm text-muted">{[business.taxId && `NIT ${business.taxId}`, business.phone, business.address].filter(Boolean).join(" · ")}</p>
            </div>
            <div className="text-right">
              <p className="text-sm font-semibold uppercase tracking-wider text-muted">Cotización</p>
              <p className="text-2xl font-bold">#{q.number}</p>
              <Badge tone={q.status === "CONVERTED" ? "income" : "info"}>{q.status === "CONVERTED" ? "Vendida" : "Abierta"}</Badge>
            </div>
          </header>
          <div className="grid grid-cols-2 gap-4 py-5 text-sm">
            <div>
              <p className="text-muted">Cliente</p>
              <p className="font-semibold">{q.client?.name ?? "Sin cliente"}</p>
              {q.client?.phone ? <p className="text-muted">{q.client.phone}</p> : null}
            </div>
            <div className="text-right">
              <p className="text-muted">Fecha</p>
              <p className="font-semibold">{formatDate(q.createdAt)}</p>
              {q.validUntil ? <p className="text-muted">Válida hasta {formatDate(q.validUntil)}</p> : null}
            </div>
          </div>
          <table className="w-full text-[15px]">
            <thead>
              <tr className="border-y border-line text-left text-xs uppercase tracking-wider text-muted">
                <th className="py-2 font-semibold">Producto</th>
                <th className="py-2 text-right font-semibold">Cant.</th>
                <th className="hidden py-2 text-right font-semibold sm:table-cell">Precio</th>
                <th className="py-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {q.items.map((i) => (
                <tr key={i.id}>
                  <td className="py-2.5 pr-2">{i.name}</td>
                  <td className="py-2.5 text-right tnum">
                    {formatQty(i.quantity)} {UNIT_LABEL[i.unit].short}
                  </td>
                  <td className="hidden py-2.5 text-right tnum sm:table-cell">{formatCOP(i.unitPrice)}</td>
                  <td className="py-2.5 text-right font-semibold tnum">{formatCOP(i.subtotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="ml-auto mt-4 max-w-xs space-y-1 text-[15px]">
            {q.discount ? (
              <>
                <p className="flex justify-between text-muted">
                  <span>Subtotal</span>
                  <span className="tnum">{formatCOP(q.subtotal)}</span>
                </p>
                <p className="flex justify-between text-muted">
                  <span>Descuento</span>
                  <span className="tnum">-{formatCOP(q.discount)}</span>
                </p>
              </>
            ) : null}
            <p className="flex justify-between border-t border-line pt-2 text-lg font-bold">
              <span>Total</span>
              <span className="tnum">{formatCOP(q.total)}</span>
            </p>
          </div>
          {q.notes ? <p className="mt-5 rounded-xl bg-surface p-4 text-sm text-ink-soft">{q.notes}</p> : null}
          {q.sale ? (
            <p className="mt-4 text-sm print:hidden">
              Convertida en la{" "}
              <Link href={`/transacciones/${q.sale.id}`} className="font-semibold underline">
                venta #{q.sale.number}
              </Link>
              .
            </p>
          ) : null}
        </article>
        <QuoteActions id={q.id} number={q.number} open={q.status === "OPEN"} whatsapp={wa} />
      </div>
    </>
  );
}
