import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "./login-form";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("auth.login");
  return { title: t("metaTitle") };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const t = await getTranslations("auth.login");
  return (
    <>
      <h1 className="text-[28px] font-bold tracking-tight">{t("title")}</h1>
      <p className="mt-1.5 text-muted">{t("subtitle")}</p>
      <LoginForm next={next?.startsWith("/") && !next.startsWith("//") ? next : "/"} />
      <p className="mt-8 text-center text-sm text-muted">
        {t("noAccount")}{" "}
        <Link href="/registro" className="font-semibold text-ink underline underline-offset-2">
          {t("createFree")}
        </Link>
      </p>
    </>
  );
}
