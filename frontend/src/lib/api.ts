const API = (import.meta as any).env?.VITE_API_BASE ?? "/api";

export const request = async <T>(
  path: string,
  token?: string,
  init: RequestInit = {},
): Promise<T> => {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  const res = await fetch(`${API}${path}`, { ...init, headers });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token)
      window.dispatchEvent(new Event("dacn-auth-expired"));
    const validation = body?.errors
      ? Object.values(body.errors).flat().filter(Boolean).join(" ")
      : "";
    throw new Error(
      body?.detail ||
        body?.message ||
        validation ||
        body?.title ||
        (res.status === 401
          ? "Phi?n ??ng nh?p ?? h?t h?n."
          : `Y?u c?u th?t b?i (${res.status})`),
    );
  }
  return body as T;
};
export const send = (method: string, body?: unknown): RequestInit => ({
  method,
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});
