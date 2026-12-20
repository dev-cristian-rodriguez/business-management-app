import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

/** Expected, user-facing error with a Spanish message. */
export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
    /** Stable machine-readable code for clients (e.g. "FEATURE_UNAVAILABLE"). */
    public code?: string,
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
  if (!req.headers.get("content-type")?.includes("application/json")) throw new AppError("Content-Type debe ser application/json", 415);
  try {
    return await req.json();
  } catch {
    throw new AppError("El cuerpo de la petición no es JSON válido");
  }
}

export function toErrorResponse(err: unknown) {
  if (err instanceof ZodError) {
    const issue = err.issues[0];
    return NextResponse.json({ error: issue?.message ?? "Datos inválidos", issues: err.issues }, { status: 400 });
  }
  if (err instanceof AppError) return NextResponse.json({ error: err.message, ...(err.code ? { code: err.code } : {}) }, { status: err.status });
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2025") return NextResponse.json({ error: "El registro no existe o cambió. Recarga e intenta de nuevo." }, { status: 409 });
    if (err.code === "P2002") return NextResponse.json({ error: "Ya existe un registro con esos datos" }, { status: 409 });
    if (err.code === "P2003") return NextResponse.json({ error: "Referencia inválida" }, { status: 400 });
    if (err.code === "P2034") return NextResponse.json({ error: "Otro movimiento se registró al mismo tiempo. Intenta de nuevo." }, { status: 409 });
  }
  if (err instanceof Prisma.PrismaClientInitializationError) {
    return NextResponse.json({ error: "No hay conexión con la base de datos" }, { status: 503 });
  }
  console.error(err);
  return NextResponse.json({ error: "Error inesperado del servidor" }, { status: 500 });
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
