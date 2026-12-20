import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { RegisterForm } from "./register-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.register");
  return { title: t("metaTitle") };
}

export default async function RegisterPage() {
  const t = await getTranslations("auth.register");
  return (
    <>
      <h1 className="text-[28px] font-bold tracking-tight">{t("title")}</h1>
      <p className="mt-1.5 text-muted">{t("subtitle")}</p>
      <RegisterForm />
      <p className="mt-8 text-center text-sm text-muted">
        {t("haveAccount")}{" "}
        <Link href="/login" className="font-semibold text-ink underline underline-offset-2">
          {t("signIn")}
        </Link>
      </p>
    </>
  );
}
