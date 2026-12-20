import { MessageCircle, Printer } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PdfButton } from "@/components/pdf-button";
import { PrintButton } from "@/components/print-button";
import { buttonClass, FlowHeader } from "@/components/ui/core";
import { getFmt } from "@/i18n/server";
import { requirePage } from "@/server/auth";
import { getTransaction } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("transactions");
  return { title: t("receipt.metaTitle") };
}

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { business } = await requirePage();
  const [tr, tc, tcommon, fmt] = await Promise.all([getTranslations("transactions"), getTranslations("catalog"), getTranslations("common"), getFmt()]);
  const t = await getTransaction(business.id, id);
  if (!t) notFound();
  const party = t.client ?? t.supplier;
  const title = tr(`receipt.title.${t.type === "INCOME" ? (t.origin === "DEBT_PAYMENT" ? "payment" : "sale") : "expense"}`);
  const heading = tr("receipt.heading", { title, number: String(t.number) });
  const unitShort = (u: string) => tc(`unitShort.${u}`);
  const methodShort = (m: string) => tc(`methodShort.${m}`);
  const text = [
    `*${business.name}*`,
    heading,
    fmt.longDateTime(t.occurredAt),
    "",
    ...t.items.map((i) => `${fmt.qty(i.quantity)} ${unitShort(i.unit)} ${i.name} — ${fmt.cop(i.subtotal)}`),
    t.items.length ? "" : t.description,
    t.discount ? tr("receipt.text.discount", { amount: fmt.cop(t.discount) }) : "",
    tr("receipt.text.total", { amount: fmt.cop(t.amount) }),
    t.status === "CREDIT" ? tr("receipt.text.balanceDue", { amount: fmt.cop(t.debt?.balance ?? t.amount) }) : tr("receipt.text.paidWith", { methods: t.payments.map((p) => methodShort(p.method)).join(" + ") }),
  ]
    .filter((l) => l !== undefined)
    .join("\n");
  const phone = party?.phone?.replace(/\D/g, "");
  const wa = `https://wa.me/${phone ? (phone.length === 10 ? `57${phone}` : phone) : ""}?text=${encodeURIComponent(text)}`;

  return (
    <>
      <FlowHeader title={tr("receipt.metaTitle")} back={`/transacciones/${t.id}`} />
      <div className="px-4 pb-8 pt-4 md:px-0">
        <article className="mx-auto max-w-sm rounded-2xl border border-line bg-white p-6 font-mono text-[13px] shadow-card print:max-w-none print:border-0 print:shadow-none">
          <header className="text-center">
            <p className="font-sans text-lg font-bold">{business.name}</p>
            {business.taxId ? <p>{tr("receipt.taxId", { taxId: business.taxId })}</p> : null}
            {business.address ? <p>{business.address}</p> : null}
            {business.phone ? <p>{tr("receipt.phone", { phone: business.phone })}</p> : null}
          </header>
          <div className="my-4 border-t border-dashed border-line-strong" />
          <p className="font-sans font-semibold">{heading}</p>
          <p>{fmt.longDateTime(t.occurredAt)}</p>
          {party ? <p>{tr(t.client ? "receipt.client" : "receipt.supplier", { name: party.name })}</p> : null}
          {t.createdBy ? <p>{tr("receipt.servedBy", { name: t.createdBy.name })}</p> : null}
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
                        {fmt.qty(i.quantity)} {unitShort(i.unit)} × {fmt.cop(i.unitPrice)}
                      </span>
                    </td>
                    <td className="pb-1.5 text-right">{fmt.cop(i.subtotal)}</td>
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
                <span>{tcommon("subtotal")}</span>
                <span>{fmt.cop(t.subtotal)}</span>
              </p>
              <p className="flex justify-between">
                <span>{tcommon("discount")}</span>
                <span>-{fmt.cop(t.discount)}</span>
              </p>
            </>
          ) : null}
          <p className="flex justify-between font-sans text-base font-bold">
            <span>{tr("receipt.total")}</span>
            <span>{fmt.cop(t.amount)}</span>
          </p>
          {t.status === "CREDIT" ? (
            <p className="flex justify-between">
              <span>{tr("receipt.balanceDue")}</span>
              <span>{fmt.cop(t.debt?.balance ?? t.amount)}</span>
            </p>
          ) : (
            t.payments.map((p) => (
              <p key={p.id} className="flex justify-between">
                <span>{methodShort(p.method)}</span>
                <span>{fmt.cop(p.amount)}</span>
              </p>
            ))
          )}
          <div className="my-4 border-t border-dashed border-line-strong" />
          <p className="text-center">{tr("receipt.thanks")}</p>
        </article>
        <div className="mx-auto mt-5 grid max-w-sm grid-cols-3 gap-2 print:hidden">
          <PdfButton href={`/api/transactions/${t.id}/pdf`} />
          <PrintButton className={buttonClass("outline", "lg")}>
            <Printer size={18} /> {tcommon("print")}
          </PrintButton>
          <a href={wa} target="_blank" rel="noreferrer" className={buttonClass("income", "lg")}>
            <MessageCircle size={18} /> WhatsApp
          </a>
        </div>
      </div>
    </>
  );
}
