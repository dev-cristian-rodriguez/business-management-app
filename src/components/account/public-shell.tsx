import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguageSwitcher } from "@/components/language-switcher";
import { cn } from "@/components/ui/core";
import { Logo } from "@/components/ui/logo";
import { APP_NAME } from "@/lib/brand";

/** Links to the legal pages (auth footer, public pages). */
export async function LegalLinks({ className }: { className?: string }) {
  const t = await getTranslations("legal.common");
  return (
    <nav className={cn("flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted", className)}>
      <Link href="/terminos" className="hover:text-ink hover:underline">
        {t("terms")}
      </Link>
      <span aria-hidden>·</span>
      <Link href="/privacidad" className="hover:text-ink hover:underline">
        {t("privacy")}
      </Link>
    </nav>
  );
}

/**
 * Frame for public pages that work signed in or out (password reset, email verification,
 * legal documents): brand bar, language picker, centered content and legal links.
 */
export async function PublicShell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="flex min-h-dvh flex-col bg-white">
      <header className="bg-brand print:hidden">
        <div className={cn("mx-auto flex items-center justify-between gap-3 px-5 py-4", wide ? "max-w-3xl" : "max-w-md")}>
          <Link href="/" className="flex items-center gap-2.5">
            <Logo size={34} />
            <span className="font-bold">{APP_NAME}</span>
          </Link>
          <LanguageSwitcher variant="compact" />
        </div>
      </header>
      <main className={cn("mx-auto flex w-full flex-1 flex-col px-6 py-10", wide ? "max-w-3xl" : "max-w-[420px] justify-center")}>{children}</main>
      <footer className="border-t border-line py-5 print:hidden">
        <LegalLinks />
      </footer>
    </div>
  );
}
