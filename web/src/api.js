const API = import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1";
const KEY = "auth.tokens";

export const tokenStore = {
  get() {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
  },
  set(t) { localStorage.setItem(KEY, JSON.stringify(t)); },
  clear() { localStorage.removeItem(KEY); },
};

export class ApiError extends Error {
  constructor(status, data) {
    super(formatError(data));
    this.status = status;
    this.data = data;
  }
}

function formatError(d) {
  if (!d) return "Erreur réseau";
  if (d.detail) return d.detail;
  return Object.entries(d)
    .map(([k, v]) => `${k}: ${[].concat(v).join(" ")}`)
    .join("\n");
}

let refreshing = null;
function refresh() {
  const t = tokenStore.get();
  if (!t?.refresh) return Promise.reject(new Error("no-refresh"));
  if (!refreshing) {
    refreshing = fetch(`${API}/auth/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: t.refresh }),
    })
      .then(async (r) => {
        if (!r.ok) throw new Error("refresh-failed");
        const d = await r.json();
        tokenStore.set({ access: d.access, refresh: d.refresh || t.refresh });
      })
      .finally(() => { refreshing = null; });
  }
  return refreshing;
}

export async function api(path, { method = "GET", body, auth = true, raw = false } = {}) {
  const send = () => {
    const headers = { "Content-Type": "application/json", "X-Client": "web" };
    const t = tokenStore.get();
    if (auth && t?.access) headers.Authorization = `Bearer ${t.access}`;
    return fetch(`${API}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  };

  let res;
  try { res = await send(); } catch { throw new ApiError(0, { detail: "Serveur injoignable." }); }

  if (res.status === 401 && auth && tokenStore.get()?.refresh) {
    try {
      await refresh();
      res = await send();
    } catch {
      tokenStore.clear();
      window.dispatchEvent(new Event("auth:logout"));
    }
  }
  if (raw && res.ok) return res.blob();
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data;
}
