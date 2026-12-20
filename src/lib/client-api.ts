/** Client-side messages (the server translates its own errors). Picked from <html lang>. */
const MSG = {
  en: { expired: "Your session expired", offline: "Couldn't reach the server" },
  es: { expired: "Tu sesión expiró", offline: "No se pudo conectar con el servidor" },
  pt: { expired: "Sua sessão expirou", offline: "Não foi possível conectar ao servidor" },
};
const msg = (k: keyof (typeof MSG)["en"]) => {
  const lang = (typeof document === "undefined" ? "en" : document.documentElement.lang.slice(0, 2)) as keyof typeof MSG;
  return (MSG[lang] ?? MSG.en)[k];
};

/** fetch wrapper for client components → `{ data }` or `{ error }` (already translated). */
export async function send<T = unknown>(method: "POST" | "PATCH" | "DELETE", url: string, body?: unknown): Promise<{ data?: T; error?: string }> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (res.status === 204) return {};
    const json = await res.json().catch(() => null);
    if (res.status === 401) {
      window.location.href = "/login";
      return { error: msg("expired") };
    }
    if (res.status === 403 && json?.code === "PASSWORD_CHANGE_REQUIRED") {
      window.location.href = "/cambiar-contrasena";
      return { error: json.error };
    }
    if (!res.ok) return { error: (json && typeof json.error === "string" && json.error) || `Error ${res.status}` };
    return { data: json as T };
  } catch {
    return { error: msg("offline") };
  }
}

/** GET JSON (same error contract as `send`). Pass an AbortSignal to cancel stale searches. */
export async function get<T = unknown>(url: string, signal?: AbortSignal): Promise<{ data?: T; error?: string }> {
  try {
    const res = await fetch(url, { signal, headers: { Accept: "application/json" } });
    const json = await res.json().catch(() => null);
    if (res.status === 401) {
      window.location.href = "/login";
      return { error: msg("expired") };
    }
    if (res.status === 403 && json?.code === "PASSWORD_CHANGE_REQUIRED") {
      window.location.href = "/cambiar-contrasena";
      return { error: json.error };
    }
    if (!res.ok) return { error: (json && typeof json.error === "string" && json.error) || `Error ${res.status}` };
    return { data: json as T };
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return {};
    return { error: msg("offline") };
  }
}
