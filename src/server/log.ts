/**
 * Tiny structured logger. Production: one JSON object per line on stdout/stderr, ready for
 * any log collector (CloudWatch, Loki, Datadog...). Development: a short readable line.
 *
 * Never pass cookies, request bodies, passwords or tokens in `fields`.
 * Works in both the Node and Edge runtimes (no Node-only imports).
 */
type Level = "debug" | "info" | "warn" | "error";
export type LogFields = Record<string, unknown>;

const isProd = process.env.NODE_ENV === "production";

/** Error → plain, serializable fields (name, message, stack, digest when Next sets one). */
export function errorFields(err: unknown): LogFields {
  if (err instanceof Error) {
    const digest = (err as Error & { digest?: unknown }).digest;
    return { error: err.name, message: err.message, stack: err.stack, ...(typeof digest === "string" ? { digest } : {}) };
  }
  return { message: String(err) };
}

function write(level: Level, msg: string, fields: LogFields = {}) {
  if (level === "debug" && isProd) return;
  const out = level === "error" || level === "warn" ? console.error : console.log;
  if (isProd) {
    out(JSON.stringify({ timestamp: new Date().toISOString(), level, msg, ...fields }));
    return;
  }
  const { stack, ...rest } = fields;
  const extra = Object.keys(rest).length ? ` ${JSON.stringify(rest)}` : "";
  out(`[${level}] ${msg}${extra}${typeof stack === "string" ? `\n${stack}` : ""}`);
}

export const log = {
  debug: (msg: string, fields?: LogFields) => write("debug", msg, fields),
  info: (msg: string, fields?: LogFields) => write("info", msg, fields),
  warn: (msg: string, fields?: LogFields) => write("warn", msg, fields),
  error: (msg: string, fields?: LogFields) => write("error", msg, fields),
};
