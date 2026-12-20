import { NextResponse, type NextRequest } from "next/server";

/**
 * Optimistic auth gate (cookie presence only). Real session validation happens
 * server-side in requirePage()/requireApi() on every request.
 */
const PUBLIC = ["/login", "/registro"];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = req.cookies.has("bm_session");
  const isPublic = PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (pathname.startsWith("/api/")) {
    if (pathname.startsWith("/api/auth/") || hasSession) return NextResponse.next();
    return NextResponse.json({ error: "Inicia sesión para continuar" }, { status: 401 });
  }
  if (!hasSession && !isPublic) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|sw.js|offline.html|icons/|.*\\.(?:png|jpg|svg|webp)$).*)"],
};
