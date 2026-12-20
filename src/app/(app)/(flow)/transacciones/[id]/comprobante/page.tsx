import { MessageCircle, Printer } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PdfButton } from "@/components/pdf-button";
import { PrintButton } from "@/components/print-button";
import { buttonClass, FlowHeader } from "@/components/ui/core";
import { PAYMENT_METHOD_SHORT, UNIT_LABEL } from "@/lib/catalog";
import { formatCOP, formatLongDateTime, formatQty } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { getTransaction } from "@/server/queries";

export const metadata: Metadata = { title: "Comprobante" };

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { business } = await requirePage();
  const t = await getTransaction(business.id, id);
  if (!t) notFound();
  const party = t.client ?? t.supplier;
  const title = t.type === "INCOME" ? (t.origin === "DEBT_PAYMENT" ? "Comprobante de abono" : "Comprobante de venta") : "Comprobante de gasto";
  const text = [
    `*${business.name}*`,
    `${title} #${t.number}`,
    formatLongDateTime(t.occurredAt),
    "",
    ...t.items.map((i) => `${formatQty(i.quantity)} ${UNIT_LABEL[i.unit].short} ${i.name} — ${formatCOP(i.subtotal)}`),
    t.items.length ? "" : t.description,
    t.discount ? `Descuento: -${formatCOP(t.discount)}` : "",
    `*Total: ${formatCOP(t.amount)}*`,
    t.status === "CREDIT" ? `Saldo pendiente: ${formatCOP(t.debt?.balance ?? t.amount)}` : `Pagado con: ${t.payments.map((p) => PAYMENT_METHOD_SHORT[p.method]).join(" + ")}`,
  ]
    .filter((l) => l !== undefined)
    .join("\n");
  const phone = party?.phone?.replace(/\D/g, "");
  const wa = `https://wa.me/${phone ? (phone.length === 10 ? `57${phone}` : phone) : ""}?text=${encodeURIComponent(text)}`;

  return (
    <>
      <FlowHeader title="Comprobante" back={`/transacciones/${t.id}`} />
      <div className="px-4 pb-8 pt-4 md:px-0">
        <article className="mx-auto max-w-sm rounded-2xl border border-line bg-white p-6 font-mono text-[13px] shadow-card print:max-w-none print:border-0 print:shadow-none">
          <header className="text-center">
            <p className="font-sans text-lg font-bold">{business.name}</p>
            {business.taxId ? <p>NIT/Doc: {business.taxId}</p> : null}
            {business.address ? <p>{business.address}</p> : null}
            {business.phone ? <p>Tel: {business.phone}</p> : null}
          </header>
          <div className="my-4 border-t border-dashed border-line-strong" />
          <p className="font-sans font-semibold">
            {title} #{t.number}
          </p>
          <p>{formatLongDateTime(t.occurredAt)}</p>
          {party ? <p>{t.client ? "Cliente" : "Proveedor"}: {party.name}</p> : null}
          {t.createdBy ? <p>Atendió: {t.createdBy.name}</p> : null}
          <div className="my-4 border-t border-dashed border-line-strong" />
          {t.items.length ? (
            <table className="w-full">
              <tbody>
                {t.items.map((i) => (
                  <tr key={i.id} className="align-top">
                    <td className="pb-1.5 pr-2">
                      {i.name}
                      <br />
                      <span className="text-muted">
                        {formatQty(i.quantity)} {UNIT_LABEL[i.unit].short} × {formatCOP(i.unitPrice)}
                      </span>
                    </td>
                    <td className="pb-1.5 text-right">{formatCOP(i.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p>{t.description}</p>
          )}
          <div className="my-4 border-t border-dashed border-line-strong" />
          {t.discount ? (
            <>
              <p className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatCOP(t.subtotal)}</span>
              </p>
              <p className="flex justify-between">
                <span>Descuento</span>
                <span>-{formatCOP(t.discount)}</span>
              </p>
            </>
          ) : null}
          <p className="flex justify-between font-sans text-base font-bold">
            <span>TOTAL</span>
            <span>{formatCOP(t.amount)}</span>
          </p>
          {t.status === "CREDIT" ? (
            <p className="flex justify-between">
              <span>Saldo pendiente</span>
              <span>{formatCOP(t.debt?.balance ?? t.amount)}</span>
            </p>
          ) : (
            t.payments.map((p) => (
              <p key={p.id} className="flex justify-between">
                <span>{PAYMENT_METHOD_SHORT[p.method]}</span>
                <span>{formatCOP(p.amount)}</span>
              </p>
            ))
          )}
          <div className="my-4 border-t border-dashed border-line-strong" />
          <p className="text-center">¡Gracias por tu compra!</p>
        </article>
        <div className="mx-auto mt-5 grid max-w-sm grid-cols-3 gap-2 print:hidden">
          <PdfButton href={`/api/transactions/${t.id}/pdf`} />
          <PrintButton className={buttonClass("outline", "lg")}>
            <Printer size={18} /> Imprimir
          </PrintButton>
          <a href={wa} target="_blank" rel="noreferrer" className={buttonClass("income", "lg")}>
            <MessageCircle size={18} /> WhatsApp
          </a>
        </div>
      </div>
    </>
  );
}
