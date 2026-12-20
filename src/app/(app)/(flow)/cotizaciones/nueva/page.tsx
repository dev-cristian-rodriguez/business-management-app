import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SaleFlow } from "@/components/flows/sale-flow";
import { requirePage } from "@/server/auth";
import { getPartyBrief, searchProducts } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("quotes");
  return { title: t("meta.newQuote") };
}

export default async function NewQuotePage({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const { cliente } = await searchParams;
  const { business } = await requirePage();
  const [initialPage, initialClient] = await Promise.all([searchProducts(business.id), getPartyBrief(business.id, "client", cliente)]);
  return <SaleFlow mode="quote" initialPage={initialPage} initialClient={initialClient} initialClientId={initialClient?.id} />;
}
