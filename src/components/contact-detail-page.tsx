import { notFound } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { ContactHeaderCard } from "./contacts";
import { NewDebtButton } from "./new-debt-button";
import { OpenSaleButton } from "./open-sale-button";
import { TransactionList } from "./transaction-list";
import { buttonClass, Card, cn, FlowHeader, SectionTitle } from "./ui/core";
import { EmptyState } from "./ui/empty-state";
import { can } from "@/lib/catalog";
import { formatCOP } from "@/lib/format";
import { requirePage } from "@/server/auth";
import { getContactDetail } from "@/server/queries";

export async function ContactDetailPage({ kind, id }: { kind: "client" | "supplier"; id: string }) {
  const { business, role } = await requirePage();
  const data = await getContactDetail(business.id, kind, id);
  if (!data) notFound();
  const { contact, transactions, balance, volume, count } = data;
  const client = kind === "client";
  return (
    <>
      <FlowHeader title={client ? "Cliente" : "Proveedor"} back={client ? "/clientes" : "/proveedores"} />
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
                {client ? "Te debe" : "Le debes"} <ChevronRight size={16} />
              </p>
              <p className={cn("mt-1 text-[22px] font-bold tnum", balance > 0 && (client ? "text-income" : "text-expense"))}>{formatCOP(balance)}</p>
            </Card>
          </Link>
          <Card className="p-4">
            <p className="text-[14px] text-ink-soft">{client ? "Total comprado" : "Total comprado a él"}</p>
            <p className="mt-1 text-[22px] font-bold tnum">{formatCOP(volume)}</p>
            <p className="text-xs text-muted">{count} transacciones</p>
          </Card>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {client ? (
            <>
              <OpenSaleButton clientId={contact.id} className={buttonClass("income", "lg")}>
                <Plus size={18} /> Nueva venta
              </OpenSaleButton>
              <NewDebtButton kind="RECEIVABLE" partyId={contact.id} variant="outline" size="lg">
                Fiar
              </NewDebtButton>
            </>
          ) : (
            <>
              <Link href={`/gastos/nuevo?proveedor=${contact.id}`} className={buttonClass("expense", "lg")}>
                <Plus size={18} /> Nuevo gasto
              </Link>
              <NewDebtButton kind="PAYABLE" partyId={contact.id} variant="outline" size="lg">
                Compra a crédito
              </NewDebtButton>
            </>
          )}
        </div>
        <SectionTitle>Historial de transacciones</SectionTitle>
        <Card className="overflow-hidden">
          {transactions.length ? <TransactionList items={transactions} party={false} /> : <EmptyState compact title="Sin transacciones" message="Las ventas, gastos y abonos con este contacto aparecerán aquí." />}
        </Card>
      </div>
    </>
  );
}
