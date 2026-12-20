/** fetch wrapper for client components → `{ data }` or `{ error }` (Spanish). */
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
      return { error: "Tu sesión expiró" };
    }
    if (res.status === 403 && json?.code === "PASSWORD_CHANGE_REQUIRED") {
      window.location.href = "/cambiar-contrasena";
      return { error: json.error };
    }
    if (!res.ok) return { error: (json && typeof json.error === "string" && json.error) || `Error ${res.status}` };
    return { data: json as T };
  } catch {
    return { error: "No se pudo conectar con el servidor" };
  }
}

/** GET JSON (same error contract as `send`). Pass an AbortSignal to cancel stale searches. */
export async function get<T = unknown>(url: string, signal?: AbortSignal): Promise<{ data?: T; error?: string }> {
  try {
    const res = await fetch(url, { signal, headers: { Accept: "application/json" } });
    const json = await res.json().catch(() => null);
    if (res.status === 401) {
      window.location.href = "/login";
      return { error: "Tu sesión expiró" };
    }
    if (res.status === 403 && json?.code === "PASSWORD_CHANGE_REQUIRED") {
      window.location.href = "/cambiar-contrasena";
      return { error: json.error };
    }
    if (!res.ok) return { error: (json && typeof json.error === "string" && json.error) || `Error ${res.status}` };
    return { data: json as T };
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return {};
    return { error: "No se pudo conectar con el servidor" };
  }
}
