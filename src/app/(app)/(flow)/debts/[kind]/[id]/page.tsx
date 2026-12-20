import { notFound } from "next/navigation";
import { DebtDetail } from "@/components/debtDetail";
import { FlowHeader } from "@/components/ui/core";
import { todayKey } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { getPartyDebts } from "@/server/queries";

export default async function DebtDetailPage({ params }: { params: Promise<{ kind: string; id: string }> }) {
  const { kind: k, id } = await params;
  if (k !== "receivable" && k !== "payable") notFound();
  const kind = k === "receivable" ? "RECEIVABLE" : "PAYABLE";
  const { business } = await requirePage();
  const data = await getPartyDebts(business.id, kind, id);
  if (!data) notFound();
  return (
    <>
      <FlowHeader title={data.party.name} back={`/debts?tab=${k}`} />
      <DebtDetail
        kind={kind}
        party={{ id: data.party.id, name: data.party.name, phone: data.party.phone }}
        debts={data.debts.map((d) => ({ id: d.id, description: d.description, balance: d.balance, originalAmount: d.originalAmount, status: d.status, occurredAt: d.occurredAt.toISOString(), dueDate: d.dueDate, transactionId: d.transaction?.id ?? null }))}
        payments={data.payments}
        balance={data.balance}
        openCount={data.openCount}
        businessName={business.name}
        today={todayKey()}
      />
    </>
  );
}
