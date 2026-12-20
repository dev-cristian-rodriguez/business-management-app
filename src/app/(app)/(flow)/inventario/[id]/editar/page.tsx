import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { ProductForm } from "@/components/forms/product-form";
import { FlowHeader } from "@/components/ui/core";
import { can } from "@/lib/catalog";
import { requirePage } from "@/server/auth";
import { getProductHistory } from "@/server/queries";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("inventory");
  return { title: t("meta.editProduct") };
}

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { business, role } = await requirePage();
  if (!can.manageCatalog(role)) redirect("/inventario");
  const data = await getProductHistory(business.id, id);
  if (!data) notFound();
  const t = await getTranslations("inventory");
  return (
    <>
      <FlowHeader title={t("form.editTitle")} back="/inventario" />
      <ProductForm product={data.product} />
    </>
  );
}
