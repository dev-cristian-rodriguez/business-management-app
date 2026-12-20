import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, matchAcceptLanguage, type Locale } from "@/i18n/config";

/**
 * Optimistic auth gate (cookie presence only). Real session validation happens
 * server-side in requirePage()/requireApi() on every request.
 */
const PUBLIC = ["/login", "/registro", "/olvide-contrasena", "/restablecer", "/verificar", "/terminos", "/privacidad"];
/** API endpoints reachable without a session (they do their own checks). */
const PUBLIC_API = ["/api/auth/", "/api/locale", "/api/health"];

/** Runs as middleware (no next-intl here): tiny inline copy of `errors.auth.signInRequired`. */
const SIGN_IN_REQUIRED: Record<Locale, string> = { en: "Sign in to continue", es: "Inicia sesión para continuar", pt: "Entre para continuar" };

/** bm_locale cookie, then Accept-Language, then English. */
function requestLocale(req: NextRequest): Locale {
  const cookie = req.cookies.get(LOCALE_COOKIE)?.value;
  return isLocale(cookie) ? cookie : (matchAcceptLanguage(req.headers.get("accept-language")) ?? DEFAULT_LOCALE);
}

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const hasSession = req.cookies.has("bm_session");
  const isPublic = PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  if (pathname.startsWith("/api/")) {
    if (hasSession || PUBLIC_API.some((p) => pathname === p || pathname.startsWith(p))) return NextResponse.next();
    return NextResponse.json({ error: SIGN_IN_REQUIRED[requestLocale(req)] }, { status: 401 });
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
