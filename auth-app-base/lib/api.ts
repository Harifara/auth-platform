import { storage } from "./storage";

const API_URL = (process.env.EXPO_PUBLIC_API_URL || "https://ecart-auth-api.onrender.com/api/v1").replace(/\/$/, "");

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

async function send(
  path: string,
  method: string,
  body?: unknown,
  access?: string,
  baseUrl: string = API_URL,
  extraHeaders: Record<string, string> = {}
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);
  try {
    const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
    return await fetch(`${baseUrl.replace(/\/$/, "")}${path}`, {
      method,
      headers: {
        ...(isFormData ? {} : { "Content-Type": "application/json" }),
        "X-Client": "mobile",
        ...extraHeaders,
        ...(access ? { Authorization: `Bearer ${access}` } : {}),
      },
      body: body !== undefined ? (isFormData ? body : JSON.stringify(body)) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
  }
}

let refreshing: Promise<void> | null = null;

function refreshTokens(): Promise<void> {
  if (!refreshing) {
    refreshing = (async () => {
      const tokens = await storage.getTokens();
      if (!tokens) throw new ApiError(401, null);
      const res = await send("/auth/token/refresh/", "POST", { refresh: tokens.refresh });
      if (!res.ok) throw new ApiError(res.status, null);
      const data = await res.json();
      await storage.setTokens({ access: data.access, refresh: data.refresh ?? tokens.refresh });
    })().finally(() => {
      refreshing = null;
    });
  }
  return refreshing;
}

export async function api<T = any>(
  path: string,
  opts: {
    method?: string;
    body?: unknown;
    auth?: boolean;
    baseUrl?: string;
    headers?: Record<string, string>;
  } = {}
): Promise<T> {
  const {
    method = "GET",
    body,
    auth = true,
    baseUrl = API_URL,
    headers = {},
  } = opts;
  const tokens = auth ? await storage.getTokens() : null;
  let res = await send(path, method, body, tokens?.access, baseUrl, headers);

  if (res.status === 401 && auth && tokens) {
    try {
      await refreshTokens();
    } catch (error) {
      if (error instanceof NetworkError) throw error;
      await storage.clear();
      onSessionExpired?.();
      throw new ApiError(401, { detail: "Session expirée, reconnectez-vous." });
    }
    res = await send(
      path,
      method,
      body,
      (await storage.getTokens())?.access,
      baseUrl,
      headers
    );
  }

  if (res.status === 204) return null as T;
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}
