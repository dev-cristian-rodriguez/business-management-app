import type { Instrumentation } from "next";
import { errorFields, log } from "@/server/log";

/**
 * Next.js instrumentation hooks (run once per server instance).
 *
 * Error reporting: if you add Sentry later (`SENTRY_DSN` set), install `@sentry/nextjs`
 * and, in `register`, `await import("../sentry.server.config")` for the nodejs runtime
 * (and `../sentry.edge.config` for edge); then call `Sentry.captureRequestError(err, request, context)`
 * at the end of `onRequestError` below. The JSON log line stays useful either way.
 */
export async function register() {
  if (process.env.SENTRY_DSN) log.info("SENTRY_DSN is set but Sentry is not wired; see src/instrumentation.ts");
  // Daily housekeeping (expired sessions/tokens, stale rate limits, orphan photos, old audit log).
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production") {
    const { scheduleMaintenance } = await import("@/server/maintenance");
    scheduleMaintenance();
  }
}

/**
 * One structured line per uncaught server error (render, route handler, server action, proxy).
 * Only the route, method and error details are logged: never headers, cookies or bodies.
 */
export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  log.error("request.error", {
    route: context.routePath,
    routeType: context.routeType,
    method: request.method,
    path: request.path.split("?")[0],
    ...errorFields(err),
  });
};
