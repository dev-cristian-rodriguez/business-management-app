import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SaleFlow } from "@/components/flows/saleFlow";
import { isDateKey } from "@/lib/dates";
import { requirePage } from "@/server/auth";
import { getPartyBrief, getProductsByIds, getQuote, searchProducts } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("sales");
  return { title: t("meta.newSale") };
}

export default async function NewSalePage({ searchParams }: { searchParams: Promise<{ type?: string; client?: string; debt?: string; quote?: string; date?: string }> }) {
  const sp = await searchParams;
  const { business } = await requirePage();
  const quote = sp.quote ? await getQuote(business.id, sp.quote) : null;
  const usableQuote = quote && quote.status === "OPEN" ? quote : null;
  const clientId = usableQuote?.clientId ?? sp.client;
  const quoteLines = usableQuote?.items.filter((i) => i.productId) ?? [];
  const [initialPage, initialClient, quoteProducts] = await Promise.all([
    // A free sale has no product list.
    sp.type === "free" ? { items: [], nextCursor: null } : searchProducts(business.id),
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
      key={`${sp.type}-${sp.quote ?? ""}`}
      mode={sp.type === "free" ? "free" : "products"}
      initialPage={initialPage}
      initialClient={initialClient}
      initialClientId={initialClient?.id}
      initialDebt={sp.debt === "1"}
      defaultDate={isDateKey(sp.date) ? sp.date : undefined}
      quoteId={usableQuote?.id}
      initialCart={initialCart}
    />
  );
}
