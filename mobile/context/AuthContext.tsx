import NetInfo from "@react-native-community/netinfo";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { api, NetworkError, setSessionExpiredHandler } from "../lib/api";
import { storage, User } from "../lib/storage";

type RegisterPayload = { email: string; password: string; full_name?: string; phone?: string };

type AuthState = {
  user: User | null;
  loading: boolean;
  online: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (p: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  syncProfile: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);
export const useAuth = () => useContext(Ctx)!;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(true);
  const userRef = useRef<User | null>(null);
  userRef.current = user;

  const syncProfile = useCallback(async () => {
    if (!userRef.current) return;
    try {
      const me = await api<User>("/auth/me/");
      await storage.setUser(me);
      setUser(me);
    } catch (e) {
      // Hors ligne ou serveur indisponible : on garde la session locale.
      if (!(e instanceof NetworkError)) console.warn("sync profil:", e);
    }
  }, []);

  // Démarrage : la session locale suffit pour ouvrir l'app, même sans internet.
  useEffect(() => {
    setSessionExpiredHandler(() => setUser(null));
    (async () => {
      const [tokens, cached] = await Promise.all([storage.getTokens(), storage.getUser()]);
      if (tokens && cached) {
        setUser(cached);
        userRef.current = cached;
        setLoading(false);
        syncProfile(); // en arrière-plan, sans bloquer l'UI
      } else {
        if (tokens || cached) await storage.clear();
        setLoading(false);
      }
    })();
  }, [syncProfile]);

  // Suivi de la connexion : on resynchronise dès que le réseau revient.
  useEffect(() => {
    return NetInfo.addEventListener((s) => {
      const isOnline = !!s.isConnected && s.isInternetReachable !== false;
      setOnline(isOnline);
      if (isOnline) syncProfile();
    });
  }, [syncProfile]);

  const persist = async (d: { access: string; refresh: string; user: User }) => {
    await storage.setTokens({ access: d.access, refresh: d.refresh });
    await storage.setUser(d.user);
    setUser(d.user);
  };

  // login / register exigent internet : c'est la « première connexion ».
  const login = async (email: string, password: string) => {
    const d = await api("/auth/login/", { method: "POST", body: { email, password }, auth: false });
    await persist(d);
  };

  const register = async (p: RegisterPayload) => {
    const d = await api("/auth/register/", { method: "POST", body: p, auth: false });
    await persist(d);
  };

  const logout = async () => {
    const tokens = await storage.getTokens();
    try {
      if (tokens) await api("/auth/logout/", { method: "POST", body: { refresh: tokens.refresh }, auth: false });
    } catch {
      /* hors ligne : on déconnecte quand même localement */
    }
    await storage.clear();
    setUser(null);
  };

  return (
    <Ctx.Provider value={{ user, loading, online, login, register, logout, syncProfile }}>
      {children}
    </Ctx.Provider>
  );
}
