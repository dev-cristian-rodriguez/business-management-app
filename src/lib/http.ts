import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError, type core } from "zod";
import { hasErrorKey, translateError, type ErrorParams } from "@/i18n/errors";
import { errorFields, log } from "@/server/log";

/**
 * Expected, user-facing error. `message` is a key of the `errors` message namespace
 * (messages/<locale>/errors.json); it is translated to the user's language when the
 * response is built. Numeric params named `amount*` are formatted as money.
 *
 *   throw new AppError("transaction.alreadyPaidMin", 409, undefined, { amount: paid })
 */
export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
    /** Stable machine-readable code for clients (e.g. "FEATURE_UNAVAILABLE"). */
    public code?: string,
    public params?: ErrorParams,
  ) {
    super(message);
  }
}

/**
 * Parses a JSON body. Requiring `application/json` also blocks simple cross-site form
 * posts (they cannot set this content type without a CORS preflight) → CSRF defense
 * on top of SameSite=Lax cookies.
 */
export async function readJson(req: Request, maxBytes = MAX_JSON_BYTES): Promise<unknown> {
  if (!req.headers.get("content-type")?.includes("application/json")) throw new AppError("contentTypeJson", 415);
  const declared = Number(req.headers.get("content-length"));
  if (declared > maxBytes) throw new AppError("payloadTooLarge", 413);
  const text = await readCapped(req, maxBytes);
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError("invalidJson");
  }
}

/** Largest JSON body any endpoint accepts (a 300-line sale is ~60 KB). */
export const MAX_JSON_BYTES = 1024 * 1024;

/** Reads the body as text, aborting once it exceeds `maxBytes` (Content-Length may be absent or wrong). */
async function readCapped(req: Request, maxBytes: number): Promise<string> {
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new AppError("payloadTooLarge", 413);
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/**
 * Keeps only the keys the client actually sent. Zod 4 applies `.default()`s even inside
 * `.partial()`, so a PATCH of one field would otherwise reset every defaulted field.
 */
export function sentOnly<T extends object>(parsed: T, raw: unknown): Partial<T> {
  const sent = raw && typeof raw === "object" ? new Set(Object.keys(raw)) : new Set<string>();
  return Object.fromEntries(Object.entries(parsed).filter(([k]) => sent.has(k))) as Partial<T>;
}

async function errorBody(key: string, params?: ErrorParams, extra?: Record<string, unknown>) {
  return { error: await translateError(key, params), ...extra };
}

type Issue = core.$ZodIssue;
const SIZED = new Set(["string", "number", "int", "bigint", "array", "set"]);
const FORMATS = new Set(["email", "uuid", "guid", "url", "cuid", "cuid2", "date", "datetime", "time", "regex"]);

/**
 * Maps one of Zod's built-in issues (whose English message is not one of our keys) to a
 * specific `errors.validation.zod.*` key + params. `field` is filled in by the caller.
 * Returns null when there is nothing more specific than "check the field".
 */
export function zodIssueKey(issue: Issue): { key: string; params: ErrorParams } | null {
  const z = "validation.zod";
  const kind = (origin: string) => (origin === "int" || origin === "bigint" ? "number" : origin === "set" ? "array" : origin);
  switch (issue.code) {
    case "too_small": {
      if (!SIZED.has(issue.origin)) return null;
      const min = Number(issue.minimum);
      // `.min(1)` on a string/array is how required fields are written.
      if (min === 1 && issue.origin === "string") return { key: `${z}.required`, params: {} };
      const k = kind(issue.origin);
      return { key: `${z}.tooSmall.${k === "number" && issue.inclusive === false ? "numberExclusive" : k}`, params: { minimum: min } };
    }
    case "too_big": {
      if (!SIZED.has(issue.origin)) return null;
      const k = kind(issue.origin);
      return { key: `${z}.tooBig.${k === "number" && issue.inclusive === false ? "numberExclusive" : k}`, params: { maximum: Number(issue.maximum) } };
    }
    case "invalid_type":
      // Zod 4 omits the input from issues; a missing value says "received undefined".
      if (/received undefined/.test(issue.message)) return { key: `${z}.required`, params: {} };
      if (["number", "int", "bigint"].includes(issue.expected)) return { key: `${z}.invalidType.number`, params: {} };
      if (["string", "boolean", "array", "date"].includes(issue.expected)) return { key: `${z}.invalidType.${issue.expected}`, params: {} };
      return { key: `${z}.invalidType.other`, params: {} };
    case "invalid_value":
      return { key: `${z}.invalidValue`, params: {} };
    case "invalid_format":
      return { key: `${z}.invalidFormat.${FORMATS.has(issue.format) ? issue.format.replace(/^(guid|cuid2?)$/, "uuid").replace(/^datetime$/, "date") : "other"}`, params: {} };
    case "not_multiple_of":
      return { key: `${z}.notMultipleOf`, params: { step: Number(issue.divisor) } };
    case "unrecognized_keys":
      return { key: `${z}.unrecognizedKeys`, params: { keys: issue.keys.join(", ") } };
    default:
      return null;
  }
}

export async function toErrorResponse(err: unknown) {
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    // Our schemas use error keys; Zod's built-in messages (English) are mapped to translated ones.
    if (issue && (await hasErrorKey(issue.message))) return NextResponse.json(await errorBody(issue.message, undefined, { issues: err.issues }), { status: 400 });
    const field = issue?.path.filter((p) => typeof p === "string").at(-1);
    const mapped = issue ? zodIssueKey(issue) : null;
    if (mapped) {
      const name = field ? String(field) : await translateError("validation.zod.thisField");
      return NextResponse.json(await errorBody(mapped.key, { ...mapped.params, field: name }, { issues: err.issues }), { status: 400 });
    }
    return NextResponse.json(await errorBody(field ? "invalidField" : "invalidData", field ? { field: String(field) } : undefined, { issues: err.issues }), { status: 400 });
  }
  if (err instanceof AppError) return NextResponse.json(await errorBody(err.message, err.params, err.code ? { code: err.code } : undefined), { status: err.status });
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2025") return NextResponse.json(await errorBody("recordChanged"), { status: 409 });
    if (err.code === "P2002") return NextResponse.json(await errorBody("duplicate"), { status: 409 });
    if (err.code === "P2003") return NextResponse.json(await errorBody("invalidReference"), { status: 400 });
    if (err.code === "P2034") return NextResponse.json(await errorBody("concurrentWrite"), { status: 409 });
  }
  if (err instanceof Prisma.PrismaClientInitializationError) {
    log.error("db.unavailable", errorFields(err));
    return NextResponse.json(await errorBody("databaseUnavailable"), { status: 503 });
  }
  log.error("api.unexpected", errorFields(err));
  return NextResponse.json(await errorBody("unexpected"), { status: 500 });
}
export function route<Ctx>(handler: (req: Request, ctx: Ctx) => Promise<Response>) {
  return async (req: Request, ctx: Ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      return toErrorResponse(err);
    }
  };
}

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });
