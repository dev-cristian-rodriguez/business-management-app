export type MailMessage = { to: string; subject: string; text: string; html: string };

/** Anything that can deliver an email. */
export interface Mailer {
  send(msg: MailMessage): Promise<{ id: string }>;
}
