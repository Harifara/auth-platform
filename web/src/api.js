const API = import.meta.env.VITE_API_URL || "http://localhost:8000/api/v1";
const STOCK_ROOT = (import.meta.env.VITE_STOCK_API_URL || "http://localhost:8001").replace(/\/$/, "");
const KEY = "auth.tokens";
const ORG_KEY = "stock.active_organization";

export const tokenStore = {
  get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
  set(tokens) { localStorage.setItem(KEY, JSON.stringify(tokens)); },
  clear() { localStorage.removeItem(KEY); },
};

export class ApiError extends Error {
  constructor(status, data) {
    super(formatError(data));
    this.status = status;
    this.data = data;
  }
}

function formatError(data) {
  if (!data) return "Erreur réseau";
  if (data.detail) return data.detail;
  return Object.entries(data).map(([key, value]) => `${key}: ${[].concat(value).join(" ")}`).join("\n");
}

let refreshing = null;
function refresh() {
  const tokens = tokenStore.get();
  if (!tokens?.refresh) return Promise.reject(new Error("no-refresh"));
  if (!refreshing) {
    refreshing = fetch(`${API}/auth/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: tokens.refresh }),
    }).then(async (response) => {
      if (!response.ok) throw new Error("refresh-failed");
      const data = await response.json();
      tokenStore.set({ access: data.access, refresh: data.refresh || tokens.refresh });
    }).finally(() => { refreshing = null; });
  }
  return refreshing;
}

export async function api(path, options = {}) {
  const {
    method = "GET", body, auth = true, raw = false,
    baseUrl = API, headers: extraHeaders = {},
  } = options;
  const send = () => {
    const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
    const headers = { ...(isFormData ? {} : { "Content-Type": "application/json" }), "X-Client": "web", ...extraHeaders };
    const tokens = tokenStore.get();
    if (auth && tokens?.access) headers.Authorization = `Bearer ${tokens.access}`;
    return fetch(`${baseUrl.replace(/\/$/, "")}${path}`, {
      method, headers, body: body !== undefined ? (isFormData ? body : JSON.stringify(body)) : undefined,
    });
  };

  let response;
  try { response = await send(); }
  catch { throw new ApiError(0, { detail: "Serveur injoignable." }); }

  if (response.status === 401 && auth && tokenStore.get()?.refresh) {
    try {
      await refresh();
      response = await send();
    } catch {
      tokenStore.clear();
      window.dispatchEvent(new Event("auth:logout"));
    }
  }
  if (raw && response.ok) return response.blob();
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new ApiError(response.status, data);
  return data;
}

export function stockRootApi(path, options = {}) {
  return api(path, { ...options, baseUrl: STOCK_ROOT });
}

export function stockApi(path, options = {}) {
  const organizationId = options.organizationId || localStorage.getItem(ORG_KEY);
  const { organizationId: _ignored, headers = {}, ...rest } = options;
  return api(path, {
    ...rest,
    baseUrl: STOCK_ROOT + "/api/v1",
    headers: {
      ...headers,
      ...(organizationId ? { "X-Organization-ID": organizationId } : {}),
    },
  });
}
