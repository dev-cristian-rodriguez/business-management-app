import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { ProductForm } from "@/components/forms/product-form";
import { FlowHeader } from "@/components/ui/core";
import { can } from "@/lib/catalog";
import { prisma } from "@/lib/db";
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
  const [data, extra] = await Promise.all([
    getProductHistory(business.id, id),
    // IVA + favorite aren't part of the shared product DTO; read them here for the form.
    prisma.product.findFirst({ where: { id, businessId: business.id }, select: { taxRate: true, favorite: true } }),
  ]);
  if (!data || !extra) notFound();
  const t = await getTranslations("inventory");
  return (
    <>
      <FlowHeader title={t("form.editTitle")} back="/inventario" />
      <ProductForm product={{ ...data.product, ...extra }} />
    </>
  );
}
