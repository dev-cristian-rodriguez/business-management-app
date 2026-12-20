import type { Metadata } from "next";
import { ExpenseFlow } from "@/components/flows/expense-flow";
import { isDateKey } from "@/lib/dates";

export const metadata: Metadata = { title: "Nuevo gasto" };

export default async function NewExpensePage({ searchParams }: { searchParams: Promise<{ proveedor?: string; deuda?: string; fecha?: string }> }) {
  const sp = await searchParams;
  return <ExpenseFlow initialSupplierId={sp.proveedor} initialDebt={sp.deuda === "1"} defaultDate={isDateKey(sp.fecha) ? sp.fecha : undefined} />;
}
