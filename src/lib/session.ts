/**
 * Session cookie settings, shared by the server (sign-in) and the proxy (renewal).
 * No server-only imports: the proxy runs before any page code.
 */
export const SESSION_COOKIE = "bm_session";
/** Sessions last this long after the last visit (sliding expiry). */
export const SESSION_DAYS = 30;
export const SESSION_MS = SESSION_DAYS * 86_400_000;

export const sessionCookieOptions = (expires: Date) => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  expires,
});
