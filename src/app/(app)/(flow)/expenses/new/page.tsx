import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ExpenseFlow } from "@/components/flows/expenseFlow";
import { isDateKey } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { getExpenseLookups, getPartyBrief } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("expenses");
  return { title: t("meta.newExpense") };
}

export default async function NewExpensePage({ searchParams }: { searchParams: Promise<{ supplier?: string; debt?: string; date?: string }> }) {
  const sp = await searchParams;
  const { business } = await requirePage();
  const [lookups, initialSupplier] = await Promise.all([getExpenseLookups(business.id), getPartyBrief(business.id, "supplier", sp.supplier)]);
  return <ExpenseFlow lookups={lookups} initialSupplier={initialSupplier} initialDebt={sp.debt === "1"} defaultDate={isDateKey(sp.date) ? sp.date : undefined} />;
}
