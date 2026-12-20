import type { Metadata } from "next";
import { SaleFlow } from "@/components/flows/sale-flow";

export const metadata: Metadata = { title: "Nueva cotización" };

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { cliente } = await searchParams;
  return <SaleFlow mode="quote" initialClientId={cliente} />;
}
