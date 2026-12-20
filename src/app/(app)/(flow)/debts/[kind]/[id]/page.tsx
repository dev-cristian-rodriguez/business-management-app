import { notFound } from "next/navigation";
import { DebtDetail } from "@/components/debtDetail";
import { FlowHeader } from "@/components/ui/core";
import { todayKey } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { DEBT_DETAIL_PAGE, getPartyDebts } from "@/server/queries";

export default async function DebtDetailPage({ params, searchParams }: { params: Promise<{ kind: string; id: string }>; searchParams: Promise<{ limit?: string }> }) {
  const [{ kind: k, id }, sp] = await Promise.all([params, searchParams]);
  const limit = Math.min(2000, Math.max(DEBT_DETAIL_PAGE, Number(sp.limit) || DEBT_DETAIL_PAGE));
  if (k !== "receivable" && k !== "payable") notFound();
  const kind = k === "receivable" ? "RECEIVABLE" : "PAYABLE";
  const { business } = await requirePage();
  const data = await getPartyDebts(business.id, kind, id, limit);
  if (!data) notFound();
  return (
    <>
      <FlowHeader title={data.party.name} back={`/debts?tab=${k}`} />
      <DebtDetail
        kind={kind}
        party={{ id: data.party.id, name: data.party.name, phone: data.party.phone }}
        debts={data.debts.map((d) => ({ id: d.id, description: d.description, balance: d.balance, originalAmount: d.originalAmount, status: d.status, occurredAt: d.occurredAt.toISOString(), dueDate: d.dueDate, transactionId: d.transaction?.id ?? null }))}
        payments={data.payments}
        moreDebtsHref={data.hasMoreDebts ? `/debts/${k}/${id}?limit=${limit + DEBT_DETAIL_PAGE}` : null}
        morePaymentsHref={data.hasMorePayments ? `/debts/${k}/${id}?limit=${limit + DEBT_DETAIL_PAGE}` : null}
        balance={data.balance}
        openCount={data.openCount}
        businessName={business.name}
        today={todayKey()}
      />
    </>
  );
}
