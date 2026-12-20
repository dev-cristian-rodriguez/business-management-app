import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { ContactHeaderCard } from "./contacts";
import { NewDebtButton } from "./new-debt-button";
import { OpenSaleButton } from "./open-sale-button";
import { TransactionList } from "./transaction-list";
import { buttonClass, Card, cn, FlowHeader, SectionTitle } from "./ui/core";
import { EmptyState } from "./ui/empty-state";
import { can } from "@/lib/catalog";
import { getFmt } from "@/i18n/server";
import { requirePage } from "@/server/auth";
import { getContactDetail } from "@/server/queries";

export async function ContactDetailPage({ kind, id }: { kind: "client" | "supplier"; id: string }) {
  const { business, role } = await requirePage();
  const data = await getContactDetail(business.id, kind, id);
  if (!data) notFound();
  const { contact, transactions, balance, volume, count } = data;
  const client = kind === "client";
  const [t, fmt] = await Promise.all([getTranslations("contacts"), getFmt()]);
  return (
    <>
      <FlowHeader title={t(`kind.${kind}`)} back={client ? "/clientes" : "/proveedores"} />
      <div className="px-4 pb-8 pt-4 md:px-0">
        <ContactHeaderCard
          kind={kind}
          canDelete={can.manageCatalog(role)}
          contact={{ id: contact.id, name: contact.name, phone: contact.phone, email: contact.email, document: contact.document, note: contact.note, createdAt: contact.createdAt.toISOString() }}
        />
        <div className="mt-3 grid grid-cols-2 gap-3">
          <Link href={`/deudas/${client ? "cobrar" : "pagar"}/${contact.id}`}>
            <Card className="h-full p-4 transition hover:border-ink/25">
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
        <div className="mt-3 grid grid-cols-2 gap-3">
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
              <Link href={`/gastos/nuevo?proveedor=${contact.id}`} className={buttonClass("expense", "lg")}>
                <Plus size={18} /> {t("detail.newExpense")}
              </Link>
              <NewDebtButton kind="PAYABLE" partyId={contact.id} variant="outline" size="lg">
                {t("detail.creditPurchase")}
              </NewDebtButton>
            </>
          )}
        </div>
        <SectionTitle>{t("detail.history")}</SectionTitle>
        <Card className="overflow-hidden">
          {transactions.length ? <TransactionList items={transactions} party={false} /> : <EmptyState compact title={t("detail.emptyTitle")} message={t("detail.emptyMessage")} />}
        </Card>
      </div>
    </>
  );
}
