import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SaleFlow } from "@/components/flows/sale-flow";
import { isDateKey } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { getPartyBrief, getQuote, getSaleCatalog } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sales");
  return { title: t("meta.newSale") };
}

export default async function NewSalePage({ searchParams }: { searchParams: Promise<{ tipo?: string; cliente?: string; deuda?: string; cotizacion?: string; fecha?: string }> }) {
  const sp = await searchParams;
  const { business } = await requirePage();
  const quote = sp.cotizacion ? await getQuote(business.id, sp.cotizacion) : null;
  const usableQuote = quote && quote.status === "OPEN" ? quote : null;
  const clientId = usableQuote?.clientId ?? sp.cliente;
  const [products, initialClient] = await Promise.all([getSaleCatalog(business.id), getPartyBrief(business.id, "client", clientId)]);
  return (
    <SaleFlow
      key={`${sp.tipo}-${sp.cotizacion ?? ""}`}
      mode={sp.tipo === "libre" ? "free" : "products"}
      products={products}
      initialClient={initialClient}
      initialClientId={initialClient?.id}
      initialDebt={sp.deuda === "1"}
      defaultDate={isDateKey(sp.fecha) ? sp.fecha : undefined}
      quoteId={usableQuote?.id}
      initialCart={usableQuote?.items.filter((i) => i.productId).map((i) => ({ productId: i.productId!, quantity: i.quantity, unitPrice: i.unitPrice })) ?? []}
    />
  );
}
