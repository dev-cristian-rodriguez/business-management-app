import { CalendarDays, ChevronDown, FileText, Package, ReceiptText, TrendingUp, UserRound, UsersRound, Wallet } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProductThumb } from "@/components/product-thumb";
import { RegisterAbonoButton, TransactionActions } from "@/components/transaction-actions";
import { Badge, Card, FlowHeader } from "@/components/ui/core";
import { getFmt } from "@/i18n/server";
import { can } from "@/lib/catalog";
import { requirePage } from "@/server/auth";
import { getExpenseCategories, getTransaction } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("transactions");
  return { title: t("detail.metaTitle") };
}

function Row({ icon: Icon, label, children }: { icon: typeof CalendarDays; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <Icon size={20} className="shrink-0 text-muted" />
      <span className="flex-1 text-[16px] text-ink-soft">{label}</span>
      <span className="text-right text-[16px] font-semibold">{children}</span>
    </div>
  );
}

export default async function TransactionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { business, role } = await requirePage();
  const [tr, tc, tcommon, fmt] = await Promise.all([getTranslations("transactions"), getTranslations("catalog"), getTranslations("common"), getFmt()]);
  const t = await getTransaction(business.id, id);
  if (!t) notFound();

  const income = t.type === "INCOME";
  const party = t.client ?? t.supplier;
  const openDebt = t.debt && t.debt.status === "OPEN" ? t.debt : null;
  const back = openDebt || t.origin === "DEBT_PAYMENT" ? (party ? `/deudas/${t.client ? "cobrar" : "pagar"}/${party.id}` : "/deudas") : `/balance?tab=${income ? "ingresos" : "egresos"}`;
  const methods = t.status === "CREDIT" ? tc("txStatus.debt") : t.payments.map((p) => `${tc(`methodShort.${p.method}`)}${t.payments.length > 1 ? ` ${fmt.cop(p.amount)}` : ""}`).join(" + ");
  const kindKey = t.origin === "DEBT_PAYMENT" ? "payment" : income ? "sale" : "expense";

  return (
    <>
      <FlowHeader title={tr(`detail.title.${kindKey}`)} back={back} />
      <div className="flex flex-1 flex-col px-4 pt-4 md:px-0">
        <Card className="px-5 pb-3 pt-5">
          <h2 className="text-xl font-bold">{tr(`detail.summary.${kindKey}`)}</h2>
          <p className="text-[15px] text-muted">{tr("detail.number", { number: String(t.number) })}</p>
          <div className="my-4 border-t border-line" />
          <p className="text-[14px] font-semibold text-muted">{tr("detail.concept")}</p>
          <p className="mt-0.5 text-[18px] font-bold">{t.description}</p>
          <div className="my-4 border-t border-line" />
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[14px] font-semibold text-muted">{openDebt ? tr("detail.debt") : tcommon("total")}</p>
              <p className="text-[32px] font-bold leading-tight tnum">{fmt.cop(openDebt ? openDebt.balance : t.amount)}</p>
              {openDebt && openDebt.balance !== t.amount ? <p className="text-sm text-muted">{tr("detail.ofPaid", { total: fmt.cop(t.amount), paid: fmt.cop(t.amount - openDebt.balance) })}</p> : null}
            </div>
            {t.status === "CREDIT" ? (
              <Badge tone={t.debt?.status === "PAID" ? "income" : "expense"} className="px-3 py-1 text-sm">
                {t.debt?.status === "PAID" ? tc("txStatus.settled") : tr("status.credit")}
              </Badge>
            ) : (
              <Badge tone={income ? "income" : "expense"} className="px-3 py-1 text-sm">
                {income ? tc("txStatus.paid") : tr("status.paidExpense")}
              </Badge>
            )}
          </div>
          {t.discount > 0 ? (
            <p className="mt-1 text-sm text-muted">
              {tr("detail.subtotalDiscount", { subtotal: fmt.cop(t.subtotal), discount: fmt.cop(t.discount) })}
            </p>
          ) : null}
          <div className="my-4 border-t border-line" />
          <Row icon={CalendarDays} label={tr("detail.dateTime")}>
            {fmt.longDateTime(t.occurredAt)}
          </Row>
          {party ? (
            <Row icon={UserRound} label={tr(t.client ? "detail.client" : "detail.supplier")}>
              <Link href={`/${t.client ? "clientes" : "proveedores"}/${party.id}`} className="hover:underline">
                {party.name}
              </Link>
            </Row>
          ) : null}
          {t.category ? (
            <Row icon={FileText} label={tr("detail.category")}>
              {t.category.name}
            </Row>
          ) : null}
          <Row icon={Wallet} label={tr("detail.method")}>
            {methods}
          </Row>
          <Row icon={UsersRound} label={tr("detail.employee")}>
            {t.createdBy?.name ?? "—"}
          </Row>
          {t.items.length ? (
            <Row icon={Package} label={tr("detail.lineItems")}>
              {t.items.length}
            </Row>
          ) : null}
          {t.profit !== null ? (
            <Row icon={TrendingUp} label={tr("detail.profit")}>
              <span className={t.profit < 0 ? "text-expense" : "text-income"}>{fmt.cop(t.profit)}</span>
            </Row>
          ) : null}
          {t.quote ? (
            <Row icon={ReceiptText} label={tr("detail.quote")}>
              <Link href={`/cotizaciones/${t.quote.id}`} className="hover:underline">
                #{t.quote.number}
              </Link>
            </Row>
          ) : null}
          {t.notes ? <p className="mt-2 rounded-xl bg-surface p-3 text-[15px] text-ink-soft">{t.notes}</p> : null}
        </Card>

        {openDebt && party ? (
          <div className="mt-4 print:hidden">
            <RegisterAbonoButton abono={{ kind: t.client ? "RECEIVABLE" : "PAYABLE", partyId: party.id, debtId: openDebt.id, balance: openDebt.balance }} label={`${party.name} · ${t.description}`} />
          </div>
        ) : null}

        {t.items.length ? (
          <details open className="group mt-4 rounded-2xl border border-line bg-white shadow-card">
            <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-[17px] font-bold">
              {tr("detail.products")} <ChevronDown size={20} className="transition group-open:rotate-180" />
            </summary>
            <ul className="divide-y divide-line border-t border-line">
              {t.items.map((it) => (
                <li key={it.id} className="flex items-center gap-3 px-5 py-3">
                  <ProductThumb imageId={it.imageId} name={it.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{it.name}</p>
                    <p className="text-sm text-muted tnum">
                      {fmt.qty(it.quantity)} {tc(`unitShort.${it.unit}`)} × {fmt.cop(it.unitPrice)}
                    </p>
                  </div>
                  <span className="font-semibold tnum">{fmt.cop(it.subtotal)}</span>
                </li>
              ))}
            </ul>
          </details>
        ) : null}

        {t.debt && t.debt.payments.length ? (
          <Card className="mt-4 p-5">
            <p className="text-[17px] font-bold">{tr("detail.payments")}</p>
            <ul className="mt-2 divide-y divide-line">
              {t.debt.payments.map((p) => (
                <li key={p.id} className="flex justify-between py-2.5 text-[15px]">
                  <span className="text-muted">
                    {fmt.longDateTime(p.occurredAt)} · {tc(`methodShort.${p.method}`)}
                  </span>
                  <span className="font-semibold text-income tnum">{fmt.cop(p.amount)}</span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        {t.debtPayments.length ? (
          <Card className="mt-4 p-5">
            <p className="text-[17px] font-bold">{tr("detail.appliedTo")}</p>
            <ul className="mt-2 divide-y divide-line">
              {t.debtPayments.map((p) => (
                <li key={p.id} className="flex justify-between gap-3 py-2.5 text-[15px]">
                  {p.debt.transaction ? (
                    <Link href={`/transacciones/${p.debt.transaction.id}`} className="truncate hover:underline">
                      #{p.debt.transaction.number} · {p.debt.description}
                    </Link>
                  ) : (
                    <span className="truncate">{p.debt.description}</span>
                  )}
                  <span className="font-semibold tnum">{fmt.cop(p.amount)}</span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}

        <TransactionActions
          id={t.id}
          number={t.number}
          description={t.description}
          notes={t.notes}
          occurredAt={t.occurredAt.toISOString()}
          canManage={can.deleteTransactions(role)}
          backHref={back}
          abono={null}
          edit={{
            type: t.type,
            status: t.status,
            amount: t.amount,
            canEditAmount: t.items.length === 0 && t.origin !== "DEBT_PAYMENT" && t.payments.length <= 1,
            method: t.payments.length === 1 ? t.payments[0].method : null,
            canEditMethod: t.status === "PAID" && t.payments.length === 1,
            party: (t.type === "INCOME" ? t.client : t.supplier) ?? null,
            canEditParty: t.origin !== "DEBT_PAYMENT" && !(t.debt && t.debt.payments.length),
            partyRequired: !!t.debt,
            categoryId: t.categoryId,
            categories: t.type === "EXPENSE" && t.origin !== "DEBT_PAYMENT" && can.deleteTransactions(role) ? await getExpenseCategories(business.id) : [],
          }}
        />
      </div>
    </>
  );
}
