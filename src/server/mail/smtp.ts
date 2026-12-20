import "server-only";
import type { Mailer } from "./types";

/**
 * Real email delivery: plug in a provider here when one is chosen.
 *
 * Options (any works; all have free tiers):
 *  - SMTP (any provider): `npm i nodemailer` and
 *      const t = nodemailer.createTransport(process.env.SMTP_URL);
 *      const info = await t.sendMail({ from: process.env.MAIL_FROM, ...msg });
 *      return { id: info.messageId };
 *  - Amazon SES (same AWS account as the S3 bucket): `@aws-sdk/client-sesv2` SendEmailCommand.
 *  - Resend / Postmark HTTP APIs.
 * Then set MAIL_DRIVER=smtp, MAIL_FROM="Business Management <no-reply@yourdomain>" and the
 * provider's credentials.
 */
export class SmtpMailer implements Mailer {
  async send(): Promise<{ id: string }> {
    throw new Error("MAIL_DRIVER=smtp is not configured yet: implement src/server/mail/smtp.ts");
  }
}
