import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ProductForm } from "@/components/forms/product-form";
import { FlowHeader } from "@/components/ui/core";
import { can } from "@/lib/catalog";
import { requirePage } from "@/server/auth";
import { getProductHistory } from "@/server/queries";

export const metadata: Metadata = { title: "Editar producto" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { business, role } = await requirePage();
  if (!can.manageCatalog(role)) redirect("/inventario");
  const data = await getProductHistory(business.id, id);
  if (!data) notFound();
  return (
    <>
      <FlowHeader title="Editar producto" back="/inventario" />
      <ProductForm product={data.product} />
    </>
  );
}
