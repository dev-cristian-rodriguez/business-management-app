import { enqueue, postJson, type OutboxKind } from "@/lib/outbox";

export type SubmitOutcome<T> = { ok: true; data: T } | { queued: true } | { error: string; code: string | null };

/**
 * POSTs a sale/expense. If the network is down the payload (which carries its clientRef) goes to
 * the offline outbox instead and `{ queued: true }` comes back; the server's idempotency makes
 * the later re-post safe. Server rejections come back as `{ error, code }`.
 */
export async function submitOrQueue<T>(o: { kind: OutboxKind; url: string; body: Record<string, unknown> & { clientRef: string }; amount: number; businessId: string; userId: string; fallbackError: string }): Promise<SubmitOutcome<T>> {
  const { kind, url, body, amount, businessId, userId, fallbackError } = o;
  const r = await postJson<T>(url, body);
  if (r.status === "ok") return { ok: true, data: r.data };
  if (r.status === "network") {
    enqueue({ id: body.clientRef, kind, url, body, amount, businessId, userId });
    return { queued: true };
  }
  if (r.httpStatus === 401) window.location.href = "/login";
  else if (r.httpStatus === 403 && r.code === "PASSWORD_CHANGE_REQUIRED") window.location.href = "/cambiar-contrasena";
  return { error: r.error ?? fallbackError, code: r.code };
}
