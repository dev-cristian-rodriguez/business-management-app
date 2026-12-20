import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { ContactHeaderCard } from "./contacts";
import { NewDebtButton } from "./newDebtButton";
import { OpenSaleButton } from "./openSaleButton";
import { TransactionList, TransactionTable } from "./transactionList";
import { TableCard } from "./ui/table";
import { buttonClass, Card, cn, FlowHeader, SectionTitle } from "./ui/core";
import { EmptyState } from "./ui/emptyState";
import { can } from "@/lib/catalog";
import { getFmt } from "@/i18n/server";
import { requirePage } from "@/server/auth";
import { CONTACT_TX_PAGE, getContactDetail } from "@/server/queries";

/** `limit` (from `?limit=`) is how many transactions to show; "See more" adds a page. */
export async function ContactDetailPage({ kind, id, limit: limitParam }: { kind: "client" | "supplier"; id: string; limit?: string }) {
  const { business, role } = await requirePage();
  const limit = Math.min(2000, Math.max(CONTACT_TX_PAGE, Number(limitParam) || CONTACT_TX_PAGE));
  const data = await getContactDetail(business.id, kind, id, limit);
  if (!data) notFound();
  const { contact, transactions, hasMore, balance, volume, count } = data;
  const client = kind === "client";
  const creditLimit = "creditLimit" in contact && typeof contact.creditLimit === "number" ? contact.creditLimit : null;
  const base = client ? "/clients" : "/suppliers";
  const [t, fmt] = await Promise.all([getTranslations("contacts"), getFmt()]);
  return (
    <>
      <FlowHeader title={t(`kind.${kind}`)} back={base} />
      <div className="px-4 pb-8 pt-4 md:px-0">
        <div className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start lg:gap-x-6 lg:gap-y-3">
          <div className="lg:row-span-3">
            <ContactHeaderCard
              kind={kind}
              canDelete={can.manageCatalog(role)}
              canSetCredit={can.manageCatalog(role)}
              contact={{
                id: contact.id,
                name: contact.name,
                phone: contact.phone,
                email: contact.email,
                document: contact.document,
                note: contact.note,
                creditLimit,
                createdAt: contact.createdAt.toISOString(),
              }}
            />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3 lg:mt-0">
            <Link href={`/debts/${client ? "receivable" : "payable"}/${contact.id}`}>
              <Card className="h-full p-4 transition hover:border-line-strong hover:shadow-elevated">
                <p className="flex items-center justify-between text-[14px] text-ink-soft">
                  {t(`detail.balance.${kind}`)} <ChevronRight size={16} />
                </p>
                <p className={cn("mt-1 text-[22px] font-bold tnum", balance > 0 && (client ? "text-income" : "text-expense"))}>{fmt.cop(balance)}</p>
              </Card>
            </Link>
            <Card className="p-4">
              <p className="text-[14px] text-ink-soft">{t(`detail.volume.${kind}`)}</p>
              <p className="mt-1 text-[22px] font-bold tnum">{fmt.cop(volume)}</p>
              <p className="text-xs text-muted">{t("detail.transactionCount", { count })}</p>
            </Card>
          </div>
          {client && creditLimit != null ? (
            <Card className="mt-3 p-4 lg:mt-0">
              <p className="text-[14px] font-semibold">{t("detail.credit.title")}</p>
              <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                {[
                  {
                    label: t("detail.credit.limit"),
                    value: creditLimit,
                    tone: "",
                  },
                  {
                    label: t("detail.credit.used"),
                    value: balance,
                    tone: balance > 0 ? "text-expense" : "",
                  },
                  {
                    label: t("detail.credit.available"),
                    value: Math.max(0, creditLimit - balance),
                    tone: "text-income",
                  },
                ].map((x) => (
                  <div key={x.label} className="rounded-xl bg-surface px-2 py-2.5">
                    <p className="text-xs text-muted">{x.label}</p>
                    <p className={cn("text-[16px] font-bold tnum", x.tone)}>{fmt.cop(x.value)}</p>
                  </div>
                ))}
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface" aria-hidden>
                <div
                  className={cn("h-full rounded-full", balance >= creditLimit ? "bg-expense" : "bg-income")}
                  style={{
                    width: `${creditLimit > 0 ? Math.min(100, Math.round((balance / creditLimit) * 100)) : 100}%`,
                  }}
                />
              </div>
            </Card>
          ) : null}
          <div className="mt-3 grid grid-cols-2 gap-3 lg:mt-0">
            {client ? (
              <>
                <OpenSaleButton clientId={contact.id} className={buttonClass("income", "lg")}>
                  <Plus size={18} /> {t("detail.newSale")}
                </OpenSaleButton>
                <NewDebtButton kind="RECEIVABLE" partyId={contact.id} variant="outline" size="lg">
                  {t("detail.sellOnCredit")}
                </NewDebtButton>
              </>
            ) : (
              <>
                <Link href={`/expenses/new?supplier=${contact.id}`} className={buttonClass("expense", "lg")}>
                  <Plus size={18} /> {t("detail.newExpense")}
                </Link>
                <NewDebtButton kind="PAYABLE" partyId={contact.id} variant="outline" size="lg">
                  {t("detail.creditPurchase")}
                </NewDebtButton>
              </>
            )}
          </div>
        </div>
        <div className="min-w-0">
          <div className="md:hidden">
            <SectionTitle>{t("detail.history")}</SectionTitle>
            <Card className="overflow-hidden">
              {transactions.length ? <TransactionList items={transactions} party={false} /> : <EmptyState compact title={t("detail.emptyTitle")} message={t("detail.emptyMessage")} />}
            </Card>
          </div>
          <TableCard className="mt-6 hidden md:block" title={t("detail.history")} actions={<span className="text-sm text-muted">{t("detail.transactionCount", { count })}</span>}>
            {transactions.length ? <TransactionTable items={transactions} party={false} /> : <EmptyState compact title={t("detail.emptyTitle")} message={t("detail.emptyMessage")} />}
          </TableCard>
          {hasMore ? (
            <div className="mt-3 flex justify-center">
              <Link
                href={`${base}/${contact.id}?limit=${limit + CONTACT_TX_PAGE}`}
                scroll={false}
                replace
                className="rounded-xl border border-line-strong bg-card px-5 py-2.5 text-sm font-semibold transition hover:bg-surface"
              >
                {t("detail.seeMore")}
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </>
  );
}
