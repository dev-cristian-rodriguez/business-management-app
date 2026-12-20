import "server-only";
import { createTranslator } from "next-intl";
import accountEn from "../../../messages/en/account.json";
import accountEs from "../../../messages/es/account.json";
import accountPt from "../../../messages/pt/account.json";
import { DEFAULT_LOCALE, isLocale, type Locale } from "@/i18n/config";
import { APP_NAME } from "@/lib/brand";
import { formatShortDateTime } from "@/lib/format";
import type { MailMessage } from "./types";

/**
 * Transactional emails, rendered in the **recipient's** language (User.locale), not the
 * language of whoever triggered them. Each template returns a subject plus matching HTML
 * (inline styles only: email clients ignore stylesheets) and plain-text bodies.
 *
 * Messages come from the `account` namespace. A plain translator is used (not the request-bound
 * `getTranslations`) so emails render the same from route handlers, background work and tests.
 */
const MESSAGES = { en: accountEn, es: accountEs, pt: accountPt } as const;
type Recipient = { name: string; email: string; locale: string };
export type Rendered = Omit<MailMessage, "to">;

function translator(locale: string) {
  const l: Locale = isLocale(locale) ? locale : DEFAULT_LOCALE;
  return { l, t: createTranslator({ locale: l, messages: { account: MESSAGES[l] }, namespace: "account.email" }) };
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Shared layout: brand header, greeting, paragraphs, optional button, footnotes, footer. */
function layout(o: { greeting: string; paragraphs: string[]; button?: { label: string; url: string }; fallback?: string; notes: string[]; footer: string }): { html: string; text: string } {
  const p = (s: string) => `<p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#16212e">${esc(s)}</p>`;
  const small = (s: string) => `<p style="margin:0 0 8px;font-size:13px;line-height:1.5;color:#5b6573">${esc(s)}</p>`;
  const button = o.button
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px"><tr><td style="border-radius:12px;background:#16212e">
<a href="${esc(o.button.url)}" style="display:inline-block;padding:14px 24px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:12px">${esc(o.button.label)}</a>
</td></tr></table>${o.fallback ? small(o.fallback) + `<p style="margin:0 0 20px;font-size:13px;word-break:break-all"><a href="${esc(o.button.url)}" style="color:#2563eb">${esc(o.button.url)}</a></p>` : ""}`
    : "";
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e6e8eb">
<tr><td style="background:#ffd23f;padding:18px 28px;font-size:17px;font-weight:700;color:#16212e">${esc(APP_NAME)}</td></tr>
<tr><td style="padding:28px">
${p(o.greeting)}${o.paragraphs.map(p).join("")}${button}${o.notes.map(small).join("")}
</td></tr>
<tr><td style="padding:16px 28px;border-top:1px solid #e6e8eb;font-size:12px;color:#8a929c">${esc(o.footer)}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [o.greeting, "", ...o.paragraphs.flatMap((s) => [s, ""]), ...(o.button ? [`${o.button.label}: ${o.button.url}`, ""] : []), ...o.notes, "", "—", o.footer].join("\n");
  return { html, text };
}

export function passwordResetEmail(to: Recipient, url: string): Rendered {
  const { t } = translator(to.locale);
  return {
    subject: t("reset.subject", { app: APP_NAME }),
    ...layout({
      greeting: t("greeting", { name: to.name.split(" ")[0] }),
      paragraphs: [t("reset.body", { app: APP_NAME })],
      button: { label: t("reset.button"), url },
      fallback: t("linkFallback"),
      notes: [t("reset.expiry"), t("reset.ignore")],
      footer: t("footer", { app: APP_NAME, email: to.email }),
    }),
  };
}

export function verifyEmailEmail(to: Recipient, url: string): Rendered {
  const { t } = translator(to.locale);
  return {
    subject: t("verify.subject", { app: APP_NAME }),
    ...layout({
      greeting: t("greeting", { name: to.name.split(" ")[0] }),
      paragraphs: [t("verify.body", { app: APP_NAME })],
      button: { label: t("verify.button"), url },
      fallback: t("linkFallback"),
      notes: [t("verify.expiry"), t("verify.ignore")],
      footer: t("footer", { app: APP_NAME, email: to.email }),
    }),
  };
}

export function passwordChangedEmail(to: Recipient, resetUrl: string, at = new Date()): Rendered {
  const { t, l } = translator(to.locale);
  return {
    subject: t("passwordChanged.subject", { app: APP_NAME }),
    ...layout({
      greeting: t("greeting", { name: to.name.split(" ")[0] }),
      paragraphs: [t("passwordChanged.body", { app: APP_NAME, when: formatShortDateTime(at, l) }), t("passwordChanged.notYou")],
      button: { label: t("passwordChanged.button"), url: resetUrl },
      notes: [],
      footer: t("footer", { app: APP_NAME, email: to.email }),
    }),
  };
}
