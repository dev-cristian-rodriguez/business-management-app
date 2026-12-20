"use client";

import { MailWarning, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { send } from "@/lib/clientApi";
import { useApp } from "@/components/shell/appProvider";

const DISMISS_KEY = "bm_verify_banner_dismissed";

/**
 * Nudge for accounts whose email isn't verified yet. Never blocks the app; dismissing hides it
 * for the rest of the browser session (it comes back next time until the email is confirmed).
 */
export function VerifyEmailBanner({ email }: { email: string }) {
  const t = useTranslations("account.banner");
  const { toast } = useApp();
  const [hidden, setHidden] = useState(true);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  // Read sessionStorage after mount (not during render) to keep server and client markup equal.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time sync from browser storage
    setHidden(sessionStorage.getItem(DISMISS_KEY) === "1");
  }, []);

  if (hidden) return null;

  async function resend() {
    setBusy(true);
    const r = await send("POST", "/api/account/verify-email");
    setBusy(false);
    if (r.error) return toast(r.error, "error");
    setSent(true);
    toast(t("sent"));
  }

  return (
    // Mobile: a card above the page. Desktop: a thin full-width strip under the top bar.
    <div className="mx-auto max-w-md px-4 pt-3 md:max-w-none md:border-b md:border-warn/20 md:bg-warn-soft md:px-8 md:pt-0 xl:px-10 print:hidden">
    <div role="status" className="flex items-start gap-3 rounded-2xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn md:mx-auto md:max-w-[1440px] md:items-center md:rounded-none md:border-0 md:bg-transparent md:px-0 md:py-2">
      <MailWarning size={20} className="mt-px shrink-0 md:mt-0 md:size-4" />
      <div className="min-w-0 flex-1 md:flex md:items-center md:gap-3">
        <p className="font-medium">{t("message", { email })}</p>
        <button type="button" onClick={resend} disabled={busy || sent} className="mt-1 font-semibold underline underline-offset-2 disabled:opacity-60 disabled:no-underline md:mt-0">
          {busy ? t("sending") : sent ? t("sent") : t("resend")}
        </button>
      </div>
      <button
        type="button"
        onClick={() => {
          sessionStorage.setItem(DISMISS_KEY, "1");
          setHidden(true);
        }}
        className="-m-1 rounded-lg p-1 hover:bg-warn/10"
        aria-label={t("dismiss")}
      >
        <X size={18} />
      </button>
    </div>
    </div>
  );
}
