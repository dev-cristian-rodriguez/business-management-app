import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Mailer, MailMessage } from "./types";

/**
 * Development mailer: nothing leaves the machine. Each email is written to
 * `.data/mail-outbox/<timestamp>-<id>.html` (open it in a browser) plus a `.json` copy,
 * and a one-line summary is logged so links can be copied from the server console.
 */
export class MockMailer implements Mailer {
  constructor(private dir = process.env.MOCK_MAIL_DIR ?? path.join(/* turbopackIgnore: true */ process.cwd(), ".data", "mail-outbox")) {}

  async send(msg: MailMessage) {
    const id = randomUUID();
    const base = path.join(this.dir, `${new Date().toISOString().replace(/[:.]/g, "-")}-${id}`);
    await mkdir(this.dir, { recursive: true });
    await Promise.all([
      writeFile(`${base}.html`, `<!-- To: ${msg.to} | Subject: ${msg.subject} -->\n${msg.html}`),
      writeFile(`${base}.json`, JSON.stringify({ id, ...msg, sentAt: new Date().toISOString() }, null, 2)),
    ]);
    if (process.env.NODE_ENV !== "test") {
      const link = msg.text.match(/https?:\/\/\S+/)?.[0];
      console.info(`[mock-mail] to=${msg.to} subject="${msg.subject}"${link ? ` link=${link}` : ""}`);
    }
    return { id };
  }
}
