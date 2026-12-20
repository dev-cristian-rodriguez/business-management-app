import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/ui/logo";
import { getContext } from "@/server/auth";
import { CreateBusinessForm } from "./form";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.createBusiness");
  return { title: t("metaTitle") };
}

export default async function CreateBusinessPage() {
  const ctx = await getContext();
  if (ctx === null) redirect("/login");
  if (ctx !== "no-business") redirect("/");
  const t = await getTranslations("auth.createBusiness");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <Logo size={44} />
      <h1 className="mt-6 text-[28px] font-bold tracking-tight">{t("title")}</h1>
      <p className="mt-1.5 text-muted">{t("subtitle")}</p>
      <CreateBusinessForm />
    </main>
  );
}
