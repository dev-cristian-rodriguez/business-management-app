import type { Metadata } from "next";
import { ExpenseFlow } from "@/components/flows/expense-flow";
import { isDateKey } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { getExpenseLookups, getPartyBrief } from "@/server/queries";

export const metadata: Metadata = { title: "Nuevo gasto" };

export default async function NewExpensePage({ searchParams }: { searchParams: Promise<{ proveedor?: string; deuda?: string; fecha?: string }> }) {
  const sp = await searchParams;
  const { business } = await requirePage();
  const [lookups, initialSupplier] = await Promise.all([getExpenseLookups(business.id), getPartyBrief(business.id, "supplier", sp.proveedor)]);
  return <ExpenseFlow lookups={lookups} initialSupplier={initialSupplier} initialDebt={sp.deuda === "1"} defaultDate={isDateKey(sp.fecha) ? sp.fecha : undefined} />;
}
