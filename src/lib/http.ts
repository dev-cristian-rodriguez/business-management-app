import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { hasErrorKey, translateError, type ErrorParams } from "@/i18n/errors";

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
export async function readJson(req: Request): Promise<unknown> {
  if (!req.headers.get("content-type")?.includes("application/json")) throw new AppError("contentTypeJson", 415);
  try {
    return await req.json();
  } catch {
    throw new AppError("invalidJson");
  }
}

async function errorBody(key: string, params?: ErrorParams, extra?: Record<string, unknown>) {
  return { error: await translateError(key, params), ...extra };
}

export async function toErrorResponse(err: unknown) {
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    // Our schemas use error keys; Zod's built-in messages (English) become a translated generic one.
    if (issue && (await hasErrorKey(issue.message))) return NextResponse.json(await errorBody(issue.message, undefined, { issues: err.issues }), { status: 400 });
    const field = issue?.path.filter((p) => typeof p === "string").at(-1);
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
    return NextResponse.json(await errorBody("databaseUnavailable"), { status: 503 });
  }
  console.error(err);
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
