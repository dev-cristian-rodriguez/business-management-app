import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PublicShell } from "@/components/account/public-shell";
import { ForgotPasswordForm } from "./form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account.forgot");
  return { title: t("metaTitle") };
}

export default function ForgotPasswordPage() {
  return (
    <PublicShell>
      <ForgotPasswordForm />
    </PublicShell>
  );
}
