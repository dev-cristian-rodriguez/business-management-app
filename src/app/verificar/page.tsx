import { CheckCircle2, XCircle } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PublicShell } from "@/components/account/public-shell";
import { ButtonLink, cn } from "@/components/ui/core";
import { verifyEmailToken } from "@/server/account";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account.verify");
  return { title: t("metaTitle") };
}

/** Landing page of the verification email: consumes the token and shows the outcome. */
export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const t = await getTranslations("account.verify");
  const ok = await verifyEmailToken(token);
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <PublicShell>
      <div>
        <span className={cn("flex h-14 w-14 items-center justify-center rounded-2xl", ok ? "bg-income-soft text-income" : "bg-expense-soft text-expense")}>
          <Icon size={26} />
        </span>
        <h1 className="mt-5 text-[28px] font-bold tracking-tight">{ok ? t("successTitle") : t("failTitle")}</h1>
        <p className="mt-2 text-muted">{ok ? t("successBody") : t("failBody")}</p>
        <ButtonLink href="/" size="lg" className="mt-8 w-full">
          {t("openApp")}
        </ButtonLink>
      </div>
    </PublicShell>
  );
}
