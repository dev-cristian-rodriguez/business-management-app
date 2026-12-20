"use client";

import { MailWarning, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { send } from "@/lib/client-api";
import { useApp } from "@/components/shell/app-provider";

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
    <div role="status" className="mx-4 mt-3 flex items-start gap-3 rounded-2xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn md:mx-0 md:mt-5 print:hidden">
      <MailWarning size={20} className="mt-px shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{t("message", { email })}</p>
        <button type="button" onClick={resend} disabled={busy || sent} className="mt-1 font-semibold underline underline-offset-2 disabled:opacity-60 disabled:no-underline">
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
  );
}
