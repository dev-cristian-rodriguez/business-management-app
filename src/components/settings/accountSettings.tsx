"use client";

import { Download, FileText, ShieldCheck, Trash2 } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { send } from "@/lib/clientApi";
import { LanguageSwitcher } from "../languageSwitcher";
import { useApp } from "../shell/appProvider";
import { ThemeSwitcher } from "../shell/themeSwitcher";
import {
  Button,
  buttonClass,
  Card,
  ErrorText,
  Field,
  inputClass,
} from "../ui/core";
import { Sheet } from "../ui/sheet";
import { useSubmit } from "./useSubmit";

export function AccountSettings({
  user,
}: {
  user: { name: string; email: string };
}) {
  const [name, setName] = useState(user.name);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const a = useSubmit();
  const b = useSubmit();
  const t = useTranslations("settings.account");
  const tCommon = useTranslations("common");
  return (
    <div className="grid gap-4">
      <Card className="p-5">
        <form
          className="space-y-4"
          onSubmit={(e) => (
            e.preventDefault(),
            a.run("PATCH", "/api/account", { name }, t("profileUpdated"))
          )}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={tCommon("email")}>
              <input className={inputClass} value={user.email} disabled />
            </Field>
            <Field label={tCommon("name")} required>
              <input
                className={inputClass}
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={120}
              />
            </Field>
          </div>
          <ErrorText>{a.error}</ErrorText>
          <Button type="submit" disabled={a.busy}>
            {tCommon("save")}
          </Button>
        </form>
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <p className="font-semibold">{t("language")}</p>
          <p className="mb-4 text-sm text-muted">{t("languageHint")}</p>
          <LanguageSwitcher variant="select" className="w-full" />
        </Card>
        <Card className="p-5">
          <p className="font-semibold">{t("theme")}</p>
          <p className="mb-4 text-sm text-muted">{t("themeHint")}</p>
          <ThemeSwitcher className="max-w-md" />
        </Card>
      </div>
      <Card className="p-5">
        <p className="mb-4 font-semibold">{t("changePassword")}</p>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await b.run(
                "PATCH",
                "/api/account",
                { currentPassword: cur, newPassword: next },
                t("passwordUpdated"),
              )
            ) {
              setCur("");
              setNext("");
            }
          }}
        >
          <div className="grid gap-4 md:grid-cols-2">
            <Field label={t("currentPassword")}>
              <input
                className={inputClass}
                type="password"
                autoComplete="current-password"
                value={cur}
                onChange={(e) => setCur(e.target.value)}
                required
              />
            </Field>
            <Field label={t("newPassword")} hint={t("passwordHint")}>
              <input
                className={inputClass}
                type="password"
                autoComplete="new-password"
                value={next}
                onChange={(e) => setNext(e.target.value)}
                required
                minLength={8}
              />
            </Field>
          </div>
          <ErrorText>{b.error}</ErrorText>
          <Button type="submit" disabled={b.busy}>
            {t("updatePassword")}
          </Button>
        </form>
      </Card>
      <DataExportCard />
      <LegalCard />
      <DeleteAccountCard />
    </div>
  );
}

/** Ley 1581 access right: the owner downloads every record of the active business as JSON. */
function DataExportCard() {
  const { session } = useApp();
  const t = useTranslations("account.settings");
  const isOwner = session.role === "OWNER";
  return (
    <Card className="p-5">
      <p className="font-semibold">{t("dataTitle")}</p>
      <p className="mb-4 text-sm text-muted">
        {t("dataBody", { business: session.business.name })}
      </p>
      {isOwner ? (
        <a
          href="/api/account/export"
          download
          className={buttonClass("outline")}
        >
          <Download size={18} /> {t("download")}
        </a>
      ) : (
        <p className="text-sm text-muted">{t("ownerOnly")}</p>
      )}
    </Card>
  );
}

function LegalCard() {
  const t = useTranslations("account.settings");
  const tl = useTranslations("legal.common");
  return (
    <Card className="p-5">
      <p className="font-semibold">{t("legalTitle")}</p>
      <p className="mb-3 text-sm text-muted">{t("legalBody")}</p>
      <div className="flex flex-wrap gap-2">
        <Link
          href="/terms"
          target="_blank"
          className={buttonClass("soft", "sm")}
        >
          <FileText size={16} /> {tl("terms")}
        </Link>
        <Link
          href="/privacy"
          target="_blank"
          className={buttonClass("soft", "sm")}
        >
          <ShieldCheck size={16} /> {tl("privacy")}
        </Link>
      </div>
    </Card>
  );
}

/** Danger zone: permanent deletion, confirmed with the current password. */
function DeleteAccountCard() {
  const t = useTranslations("account.settings");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await send("DELETE", "/api/account", { password });
    if (r.error) {
      setBusy(false);
      return setError(r.error);
    }
    window.location.href = "/login";
  }

  return (
    <Card className="border-expense/30 p-5">
      <p className="font-semibold text-expense">{t("deleteTitle")}</p>
      <p className="mt-1 text-sm text-muted">{t("deleteBody")}</p>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
        <li>{t("deleteSolo")}</li>
        <li>{t("deleteMemberships")}</li>
        <li>{t("deleteAccount")}</li>
      </ul>
      <p className="mt-3 text-sm font-medium text-ink">
        {t("deleteOwnerNote")}
      </p>
      <Button variant="danger" className="mt-4" onClick={() => setOpen(true)}>
        <Trash2 size={18} /> {t("deleteButton")}
      </Button>
      <Sheet
        open={open}
        onClose={() => {
          setOpen(false);
          setPassword("");
          setError(null);
        }}
        title={t("confirmTitle")}
        subtitle={t("confirmBody")}
      >
        <form className="space-y-4" onSubmit={confirm}>
          <Field label={t("confirmPassword")} required>
            <input
              className={inputClass}
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoFocus
            />
          </Field>
          <ErrorText>{error}</ErrorText>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="soft" size="lg" onClick={() => setOpen(false)}>
              {tCommon("cancel")}
            </Button>
            <Button
              type="submit"
              variant="expense"
              size="lg"
              disabled={busy || !password}
            >
              {busy ? t("deleting") : t("confirmSubmit")}
            </Button>
          </div>
        </form>
      </Sheet>
    </Card>
  );
}
