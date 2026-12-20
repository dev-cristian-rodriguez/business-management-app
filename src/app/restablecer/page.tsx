import { LinkIcon } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PublicShell } from "@/components/account/public-shell";
import { ButtonLink } from "@/components/ui/core";
import { isTokenValid } from "@/server/tokens";
import { ResetPasswordForm } from "./form";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("account.reset");
  return { title: t("metaTitle") };
}

/** Landing page of the reset email. The token is only checked here; it is consumed on submit. */
export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const t = await getTranslations("account.reset");
  const valid = await isTokenValid(token, "PASSWORD_RESET");
  return (
    <PublicShell>
      {valid ? (
        <>
          <h1 className="text-[28px] font-bold tracking-tight">{t("title")}</h1>
          <p className="mt-1.5 text-muted">{t("subtitle")}</p>
          <ResetPasswordForm token={token} />
        </>
      ) : (
        <div>
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-warn-soft text-warn">
            <LinkIcon size={24} />
          </span>
          <h1 className="mt-5 text-[28px] font-bold tracking-tight">{t("invalidTitle")}</h1>
          <p className="mt-2 text-muted">{t("invalidBody")}</p>
          <ButtonLink href="/olvide-contrasena" size="lg" className="mt-8 w-full">
            {t("requestNew")}
          </ButtonLink>
        </div>
      )}
    </PublicShell>
  );
}
