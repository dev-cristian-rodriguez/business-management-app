import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Logo } from "@/components/ui/logo";
import { getUserOnly } from "@/server/auth";
import { ChangePasswordForm } from "./form";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.changePassword");
  return { title: t("metaTitle") };
}

/** Forced first-login step for accounts whose password was chosen by someone else. */
export default async function ChangePasswordPage() {
  const user = await getUserOnly();
  if (!user) redirect("/login");
  if (!user.mustChangePassword) redirect("/");
  const t = await getTranslations("auth.changePassword");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6">
      <Logo size={44} />
      <h1 className="mt-6 text-[28px] font-bold tracking-tight">{t("greeting", { name: user.name.split(" ")[0] })}</h1>
      <p className="mt-1.5 text-muted">{t("body")}</p>
      <ChangePasswordForm />
    </main>
  );
}
