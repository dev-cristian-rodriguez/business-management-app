import "server-only";
import { MockMailer } from "./mock";
import { SmtpMailer } from "./smtp";
import type { Mailer, MailMessage } from "./types";

export type { Mailer, MailMessage };

let mailer: Mailer | null = null;

/** MAIL_DRIVER=mock (default: writes to .data/mail-outbox) | smtp (real delivery, see smtp.ts). */
export function getMailer(): Mailer {
  if (!mailer) mailer = process.env.MAIL_DRIVER === "smtp" ? new SmtpMailer() : new MockMailer();
  return mailer;
}
/** Tests: swap in a fake. */
export function setMailer(m: Mailer | null) {
  mailer = m;
}

/** Public base URL used in email links (APP_URL), e.g. https://app.example.com. */
export function appUrl(pathname: string) {
  return new URL(pathname, process.env.APP_URL ?? "http://localhost:3000").toString();
}
