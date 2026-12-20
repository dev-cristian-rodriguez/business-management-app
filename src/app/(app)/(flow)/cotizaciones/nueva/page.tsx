import type { Metadata } from "next";
import { SaleFlow } from "@/components/flows/sale-flow";
import { requirePage } from "@/server/auth";
import { getPartyBrief, getSaleCatalog } from "@/server/queries";

export const metadata: Metadata = { title: "Nueva cotización" };

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { cliente } = await searchParams;
  const { business } = await requirePage();
  const [products, initialClient] = await Promise.all([getSaleCatalog(business.id), getPartyBrief(business.id, "client", cliente)]);
  return <SaleFlow mode="quote" products={products} initialClient={initialClient} initialClientId={initialClient?.id} />;
}
