import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProductForm } from "@/components/forms/product-form";
import { FlowHeader } from "@/components/ui/core";
import { can } from "@/lib/catalog";
import { requirePage } from "@/server/auth";

export const metadata: Metadata = { title: "Nuevo producto" };

export default async function NewProductPage() {
  const { role } = await requirePage();
  if (!can.manageCatalog(role)) redirect("/inventario");
  return (
    <>
      <FlowHeader title="Crear producto" back="/inventario" />
      <ProductForm />
    </>
  );
}
