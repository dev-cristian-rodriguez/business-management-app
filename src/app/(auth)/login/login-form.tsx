"use client";

import { Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button, cn, ErrorText, Field, inputClass } from "@/components/ui/core";
import { send } from "@/lib/client-api";

export function LoginForm({ next }: { next: string }) {
  const t = useTranslations("auth");
  const tf = useTranslations("account.forgot");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await send("POST", "/api/auth/login", { email, password });
    if (error) {
      setBusy(false);
      return setError(error);
    }
    window.location.href = next;
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-4">
      <Field label={t("fields.email")}>
        <input className={inputClass} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required placeholder={t("fields.emailPlaceholder")} />
      </Field>
      <Field label={t("fields.password")}>
        <div className="relative">
          <input className={cn(inputClass, "pr-12")} type={show ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted hover:bg-surface" aria-label={show ? t("fields.hidePassword") : t("fields.showPassword")}>
            {show ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </Field>
      <div className="-mt-1 text-right">
        <Link href="/olvide-contrasena" className="text-sm font-medium text-muted underline-offset-2 hover:text-ink hover:underline">
          {tf("linkFromLogin")}
        </Link>
      </div>
      <ErrorText>{error}</ErrorText>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? t("login.submitting") : t("login.submit")}
      </Button>
    </form>
  );
}
