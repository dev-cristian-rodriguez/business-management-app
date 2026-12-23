import { NextResponse, type NextRequest } from "next/server";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, matchAcceptLanguage, type Locale } from "@/i18n/config";
import { SESSION_COOKIE, SESSION_MS, sessionCookieOptions } from "@/lib/session";

/**
 * Optimistic auth gate (cookie presence only). Real session validation happens
 * server-side in requirePage()/requireApi() on every request.
 */
const PUBLIC = ["/login", "/register", "/forgot-password", "/reset-password", "/verify-email", "/terms", "/privacy"];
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
  const session = req.cookies.get(SESSION_COOKIE)?.value;
  const hasSession = Boolean(session);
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
  const res = NextResponse.next();
  // Sliding expiry: full page loads push the cookie's expiry forward (the server extends the
  // stored session at most daily). An invalid token gains nothing: the server still rejects it.
  if (session && req.headers.get("sec-fetch-dest") === "document") res.cookies.set(SESSION_COOKIE, session, sessionCookieOptions(new Date(Date.now() + SESSION_MS)));
  return res;
}

export const config = {
  // `_vercel/` is the platform's own (analytics script and events): never send it to /login.
  matcher: ["/((?!_vercel/|_next/static|_next/image|favicon.ico|icon.svg|manifest.webmanifest|sw.js|offline.html|icons/|.*\\.(?:png|jpg|svg|webp)$).*)"],
};
