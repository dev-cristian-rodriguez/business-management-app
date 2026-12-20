import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SaleFlow } from "@/components/flows/sale-flow";
import { isDateKey } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { getPartyBrief, getProductsByIds, getQuote, searchProducts } from "@/server/queries";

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
  const quoteLines = usableQuote?.items.filter((i) => i.productId) ?? [];
  const [initialPage, initialClient, quoteProducts] = await Promise.all([
    // A free sale has no product list.
    sp.tipo === "libre" ? { items: [], nextCursor: null } : searchProducts(business.id),
    getPartyBrief(business.id, "client", clientId),
    getProductsByIds(business.id, quoteLines.map((i) => i.productId!)),
  ]);
  const byId = new Map(quoteProducts.map((p) => [p.id, p]));
  // Quote lines whose product still exists, with the product snapshot the cart needs.
  const initialCart = quoteLines.flatMap((i) => {
    const product = byId.get(i.productId!);
    return product ? [{ productId: product.id, product, quantity: i.quantity, unitPrice: i.unitPrice }] : [];
  });
  return (
    <SaleFlow
      key={`${sp.tipo}-${sp.cotizacion ?? ""}`}
      mode={sp.tipo === "libre" ? "free" : "products"}
      initialPage={initialPage}
      initialClient={initialClient}
      initialClientId={initialClient?.id}
      initialDebt={sp.deuda === "1"}
      defaultDate={isDateKey(sp.fecha) ? sp.fecha : undefined}
      quoteId={usableQuote?.id}
      initialCart={initialCart}
    />
  );
}
