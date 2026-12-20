import type { Metadata } from "next";
import { SaleFlow } from "@/components/flows/sale-flow";
import { isDateKey } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { getQuote } from "@/server/queries";

export const metadata: Metadata = { title: "Nueva venta" };

export default async function NewSalePage({ searchParams }: { searchParams: Promise<{ tipo?: string; cliente?: string; deuda?: string; cotizacion?: string; fecha?: string }> }) {
  const sp = await searchParams;
  const { business } = await requirePage();
  const quote = sp.cotizacion ? await getQuote(business.id, sp.cotizacion) : null;
  const usableQuote = quote && quote.status === "OPEN" ? quote : null;
  return (
    <SaleFlow
      key={`${sp.tipo}-${sp.cotizacion ?? ""}`}
      mode={sp.tipo === "libre" ? "free" : "products"}
      initialClientId={usableQuote?.clientId ?? sp.cliente}
      initialDebt={sp.deuda === "1"}
      defaultDate={isDateKey(sp.fecha) ? sp.fecha : undefined}
      quoteId={usableQuote?.id}
      initialCart={usableQuote?.items.filter((i) => i.productId).map((i) => ({ productId: i.productId!, quantity: i.quantity, unitPrice: i.unitPrice })) ?? []}
    />
  );
}
