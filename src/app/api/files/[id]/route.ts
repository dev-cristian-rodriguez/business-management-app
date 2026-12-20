import { NextResponse } from "next/server";
import { AppError, route } from "@/lib/http";
import { requireApi } from "@/server/auth";
import { openStoredFile } from "@/server/files";

/** Serves a stored file of the active business: redirect to a presigned URL (S3) or stream it (mock-S3). */
export const GET = route(async (req, { params }: { params: Promise<{ id: string }> }) => {
  const ctx = await requireApi();
  const f = await openStoredFile(ctx.business.id, (await params).id);
  if (!f) throw new AppError("Archivo no encontrado", 404);
  if (f.kind === "redirect") return NextResponse.redirect(f.url, 302);
  if (req.headers.get("if-none-match") === f.etag) return new Response(null, { status: 304 });
  return new Response(new Uint8Array(f.body), {
    headers: { "Content-Type": f.contentType, ETag: f.etag, "Cache-Control": "private, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff" },
  });
});
