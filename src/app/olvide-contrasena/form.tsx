"use client";

import { MailCheck } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button, ErrorText, Field, inputClass } from "@/components/ui/core";
import { send } from "@/lib/client-api";

export function ForgotPasswordForm() {
  const t = useTranslations("account.forgot");
  const ta = useTranslations("auth.fields");
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await send("POST", "/api/auth/forgot", { email });
    setBusy(false);
    if (r.error) return setError(r.error);
    setSentTo(email.trim());
  }

  const back = (
    <p className="mt-8 text-center text-sm">
      <Link href="/login" className="font-semibold text-ink underline underline-offset-2">
        {t("backToLogin")}
      </Link>
    </p>
  );

  if (sentTo)
    return (
      <div>
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-income-soft text-income">
          <MailCheck size={26} />
        </span>
        <h1 className="mt-5 text-[28px] font-bold tracking-tight">{t("sentTitle")}</h1>
        <p className="mt-2 text-muted">{t("sentBody", { email: sentTo })}</p>
        {back}
      </div>
    );

  return (
    <div>
      <h1 className="text-[28px] font-bold tracking-tight">{t("title")}</h1>
      <p className="mt-1.5 text-muted">{t("subtitle")}</p>
      <form onSubmit={submit} className="mt-8 space-y-4">
        <Field label={ta("email")}>
          <input className={inputClass} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder={ta("emailPlaceholder")} autoFocus />
        </Field>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" size="lg" className="w-full" disabled={busy}>
          {busy ? t("submitting") : t("submit")}
        </Button>
      </form>
      {back}
    </div>
  );
}
