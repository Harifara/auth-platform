import { storage } from "./storage";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://10.0.2.2:8000/api/v1";

export class NetworkError extends Error {
  constructor() {
    super("Connexion internet requise.");
  }
}

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(status: number, data: any) {
    super(formatError(data));
    this.status = status;
    this.data = data;
  }
}

function formatError(d: any): string {
  if (!d) return "Erreur inattendue";
  if (d.detail) return String(d.detail);
  return Object.entries(d)
    .map(([k, v]) => `${k}: ${([] as any[]).concat(v).join(" ")}`)
    .join("\n");
}

let onSessionExpired: (() => void) | null = null;
export const setSessionExpiredHandler = (fn: () => void) => {
  onSessionExpired = fn;
};

async function send(path: string, method: string, body?: unknown, access?: string) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000) // laisse le temps à un serveur Render gratuit de se réveiller;
  try {
    return await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Client": "mobile",
        ...(access ? { Authorization: `Bearer ${access}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
  }
}

let refreshing: Promise<void> | null = null;

/** Rafraîchit les tokens. NetworkError => on garde la session (mode hors ligne). */
function refreshTokens(): Promise<void> {
  if (!refreshing) {
    refreshing = (async () => {
      const tokens = await storage.getTokens();
      if (!tokens) throw new ApiError(401, null);
      const res = await send("/auth/token/refresh/", "POST", { refresh: tokens.refresh });
      if (!res.ok) throw new ApiError(res.status, null);
      const d = await res.json();
      await storage.setTokens({ access: d.access, refresh: d.refresh ?? tokens.refresh });
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

export async function api<T = any>(
  path: string,
  opts: { method?: string; body?: unknown; auth?: boolean } = {}
): Promise<T> {
  const { method = "GET", body, auth = true } = opts;
  const tokens = auth ? await storage.getTokens() : null;
  let res = await send(path, method, body, tokens?.access);

  if (res.status === 401 && auth && tokens) {
    try {
      await refreshTokens();
    } catch (e) {
      if (e instanceof NetworkError) throw e;
      // refresh refusé par le serveur : session réellement expirée/révoquée
      await storage.clear();
      onSessionExpired?.();
      throw new ApiError(401, { detail: "Session expirée, reconnectez-vous." });
    }
    res = await send(path, method, body, (await storage.getTokens())?.access);
  }

  if (res.status === 204) return null as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}
