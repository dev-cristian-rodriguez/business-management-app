import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { ProductForm } from "@/components/forms/product-form";
import { FlowHeader } from "@/components/ui/core";
import { can } from "@/lib/catalog";
import { requirePage } from "@/server/auth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("inventory");
  return { title: t("meta.newProduct") };
}

export default async function NewProductPage() {
  const { role } = await requirePage();
  if (!can.manageCatalog(role)) redirect("/inventario");
  const t = await getTranslations("inventory");
  return (
    <>
      <FlowHeader title={t("form.createTitle")} back="/inventario" />
      <ProductForm />
    </>
  );
}
