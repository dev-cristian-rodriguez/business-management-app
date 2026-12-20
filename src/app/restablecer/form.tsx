"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button, ErrorText, Field, inputClass } from "@/components/ui/core";
import { send } from "@/lib/client-api";

export function ResetPasswordForm({ token }: { token: string }) {
  const t = useTranslations("account.reset");
  const ta = useTranslations("auth.fields");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password !== confirm) return setError(t("mismatch"));
    setBusy(true);
    setError(null);
    const r = await send("POST", "/api/auth/reset", { token, password });
    if (r.error) {
      setBusy(false);
      return setError(r.error);
    }
    window.location.href = "/";
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <Field label={t("newPassword")} hint={ta("passwordHint")}>
        <input className={inputClass} type="password" autoComplete="new-password" minLength={8} maxLength={200} value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus />
      </Field>
      <Field label={t("confirm")}>
        <input className={inputClass} type="password" autoComplete="new-password" minLength={8} maxLength={200} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
