import { getTranslations } from "next-intl/server";
import { getFmt } from "@/i18n/server";
import { PublicShell } from "./public-shell";

/** Date the legal templates were last revised (YYYY-MM-DD). Update it with every change. */
export const LEGAL_UPDATED = "2026-12-19";

type Section = { title: string; body: string[] };

/** Renders the Terms or Privacy document from the `legal` namespace. */
export async function LegalDocument({ doc }: { doc: "terms" | "privacy" }) {
  const [t, tc, fmt] = await Promise.all([getTranslations(`legal.${doc}`), getTranslations("legal.common"), getFmt()]);
  const sections = t.raw("sections") as Section[];
  return (
    <PublicShell wide>
      <article>
        <h1 className="text-[28px] font-bold tracking-tight md:text-4xl">{t("title")}</h1>
        <p className="mt-2 text-sm text-muted">{tc("lastUpdated", { date: fmt.date(LEGAL_UPDATED) })}</p>
        <p role="note" className="mt-5 rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm font-medium text-warn">
          {tc("draftNotice")}
        </p>
        <p className="mt-6 text-[15px] leading-relaxed text-ink">{t("intro")}</p>
        <nav aria-label={tc("contents")} className="mt-6 rounded-2xl border border-line bg-surface p-4 print:hidden">
          <p className="mb-2 text-sm font-semibold">{tc("contents")}</p>
          <ol className="grid gap-1 text-sm sm:grid-cols-2">
            {sections.map((s, i) => (
              <li key={i}>
                <a href={`#s${i + 1}`} className="text-muted hover:text-ink hover:underline">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        {sections.map((s, i) => (
          <section key={i} id={`s${i + 1}`} className="mt-8 scroll-mt-6">
            <h2 className="text-lg font-bold">{s.title}</h2>
            {s.body.map((p, j) => (
              <p key={j} className="mt-3 text-[15px] leading-relaxed text-ink/90">
                {p}
              </p>
            ))}
          </section>
        ))}
      </article>
    </PublicShell>
  );
}
