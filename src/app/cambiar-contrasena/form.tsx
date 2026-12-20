"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { logout } from "@/components/shell/business-switcher";
import { Button, ErrorText, Field, inputClass } from "@/components/ui/core";
import { send } from "@/lib/client-api";

export function ChangePasswordForm() {
  const t = useTranslations("auth");
  const tCommon = useTranslations("common");
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) return setError(t("changePassword.mismatch"));
    setBusy(true);
    setError(null);
    const r = await send("PATCH", "/api/account", { currentPassword: current, newPassword: next });
    setBusy(false);
    if (r.error) return setError(r.error);
    window.location.href = "/";
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <Field label={t("changePassword.current")}>
        <input className={inputClass} type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
      </Field>
      <Field label={t("changePassword.new")} hint={t("fields.passwordHint")}>
        <input className={inputClass} type="password" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} required />
      </Field>
      <Field label={t("changePassword.repeat")}>
        <input className={inputClass} type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? t("changePassword.submitting") : t("changePassword.submit")}
      </Button>
      <button type="button" onClick={logout} className="w-full text-center text-sm font-medium text-muted hover:text-ink">
        {tCommon("logout")}
      </button>
    </form>
  );
}
