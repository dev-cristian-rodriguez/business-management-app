import { BarChart3, HandCoins, Package, ShieldCheck } from "lucide-react";
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { LegalLinks } from "@/components/account/publicShell";
import { LanguageSwitcher } from "@/components/languageSwitcher";
import { Logo } from "@/components/ui/logo";
import { APP_NAME } from "@/lib/brand";
import { getUserOnly } from "@/server/auth";

export const dynamic = "force-dynamic";

const FEATURES = [
  { icon: BarChart3, key: "balance" },
  { icon: HandCoins, key: "debts" },
  { icon: Package, key: "inventory" },
  { icon: ShieldCheck, key: "data" },
] as const;

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getUserOnly()) redirect("/");
  const [t, ts] = await Promise.all([getTranslations("auth.layout"), getTranslations("shell")]);
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden bg-inverse p-12 text-white lg:flex lg:flex-col">
        <div className="absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand/20 blur-3xl" aria-hidden />
        <div className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-income/20 blur-3xl" aria-hidden />
        <div className="relative flex items-center gap-3">
          <Logo size={40} />
          <span className="text-lg font-bold">{APP_NAME}</span>
        </div>
        <div className="relative my-auto max-w-lg">
          <h1 className="text-[44px] font-bold leading-[1.08] tracking-tight">
            {t.rich("headline", { brand: (c) => <span className="text-brand">{c}</span> })}
          </h1>
          <p className="mt-4 text-lg text-white/70">{ts("tagline")}</p>
          <ul className="mt-10 grid grid-cols-2 gap-5">
            {FEATURES.map(({ icon: Icon, key }) => (
              <li key={key} className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                <Icon size={22} className="text-brand" />
                <p className="mt-3 font-semibold">{t(`features.${key}.title`)}</p>
                <p className="mt-1 text-sm text-white/60">{t(`features.${key}.body`)}</p>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/40">{t("footer")}</p>
      </section>
      <section className="relative flex flex-col bg-card">
        <LanguageSwitcher variant="compact" className="absolute right-5 top-5 z-10" />
        <div className="flex items-center gap-2.5 bg-brand px-5 py-5 lg:hidden">
          <Logo size={34} />
          <span className="font-bold">{APP_NAME}</span>
        </div>
        <div className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center px-6 py-10">{children}</div>
        <footer className="border-t border-line py-5">
          <LegalLinks />
        </footer>
      </section>
    </div>
  );
}
