/** Database ids (Prisma `cuid()`) as they appear in a path segment: /clients/<id>. */
const RECORD_ID = /^c[a-z0-9]{24}$/;

/**
 * The URL as it may leave the app for analytics: page path only. The query string and hash are
 * dropped because they can carry secrets or personal data (`/reset-password?token=…`,
 * `/clients?q=<name>`), and record ids become `[id]` so visits group by page, not by client.
 */
export function redactUrl(href: string): string {
  const url = new URL(href);
  const path = url.pathname
    .split("/")
    .map((segment) => (RECORD_ID.test(segment) ? "[id]" : segment))
    .join("/");
  return url.origin + path;
}
