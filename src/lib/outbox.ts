/**
 * Offline outbox for sale / expense submits.
 *
 * Every submit carries a `clientRef` (UUID) and the server treats it idempotently, so a payload
 * can be re-posted any number of times and still records one transaction. When the network is
 * down the payload is kept in localStorage (`bm_outbox`) and `OutboxSync` re-posts it later.
 * Only submits are queued: pages themselves still need a connection.
 */

export type OutboxKind = "sale" | "expense";
export type OutboxItem = {
  /** = the payload's clientRef. */
  id: string;
  kind: OutboxKind;
  url: string;
  body: Record<string, unknown>;
  /** For the pending list (stored language-neutral; rendered with the current locale). */
  amount: number;
  /** The session that recorded it: the API writes to the active business, so only that session re-posts it. */
  businessId: string;
  userId: string;
  createdAt: number;
  attempts: number;
};

const KEY = "bm_outbox";
const EVENT = "bm-outbox-change";

/** RFC 4122 v4 UUID; falls back to getRandomValues where randomUUID is missing (plain-http LAN). */
export function uuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

/** Raw stored value: a stable snapshot for useSyncExternalStore (strings compare by value). */
export function outboxSnapshot(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function parseOutbox(raw: string | null): OutboxItem[] {
  try {
    const v: unknown = JSON.parse(raw ?? "[]");
    return Array.isArray(v) ? (v as OutboxItem[]) : [];
  } catch {
    return [];
  }
}

export function readOutbox(): OutboxItem[] {
  return typeof window === "undefined" ? [] : parseOutbox(outboxSnapshot());
}

function write(items: OutboxItem[]) {
  try {
    if (items.length) window.localStorage.setItem(KEY, JSON.stringify(items));
    else window.localStorage.removeItem(KEY);
  } catch {
    /* storage full / disabled: nothing more we can do */
  }
  window.dispatchEvent(new Event(EVENT));
}

export function enqueue(item: Omit<OutboxItem, "createdAt" | "attempts">) {
  // Same clientRef twice (double tap while offline) keeps one entry.
  write([...readOutbox().filter((i) => i.id !== item.id), { ...item, createdAt: Date.now(), attempts: 0 }]);
}

export function removeFromOutbox(id: string) {
  write(readOutbox().filter((i) => i.id !== id));
}

export function markAttempt(id: string) {
  write(readOutbox().map((i) => (i.id === id ? { ...i, attempts: i.attempts + 1 } : i)));
}

/** Calls `fn` when the outbox changes in this tab or another one. Returns the unsubscribe. */
export function subscribeOutbox(fn: () => void) {
  const onStorage = (e: StorageEvent) => e.key === KEY && fn();
  window.addEventListener(EVENT, fn);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(EVENT, fn);
    window.removeEventListener("storage", onStorage);
  };
}

export type PostResult<T> =
  | { status: "ok"; data: T }
  /** The request never reached the server (offline / DNS / connection reset). */
  | { status: "network" }
  | { status: "error"; httpStatus: number; error: string | null; code: string | null };

/** POSTs JSON and classifies the outcome, so callers can tell "offline" from "rejected". */
export async function postJson<T>(url: string, body: unknown): Promise<PostResult<T>> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return { status: "network" };
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    return { status: "network" };
  }
  const json: unknown = await res.json().catch(() => null);
  const obj = json && typeof json === "object" ? (json as Record<string, unknown>) : {};
  if (!res.ok) return { status: "error", httpStatus: res.status, error: typeof obj.error === "string" ? obj.error : null, code: typeof obj.code === "string" ? obj.code : null };
  return { status: "ok", data: json as T };
}

/** A 4xx the server will keep refusing (validation, stock, credit limit…): retrying is pointless. */
export const isPermanentRejection = (httpStatus: number, code?: string | null) =>
  httpStatus >= 400 && httpStatus < 500 && ![401, 408, 429].includes(httpStatus) && code !== "PASSWORD_CHANGE_REQUIRED";
