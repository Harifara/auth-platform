import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { api, tokenStore } from "./api.js";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const onLogout = () => setUser(null);

    window.addEventListener("auth:logout", onLogout);

    if (tokenStore.get()) {
      api("/auth/me/")
        .then(setUser)
        .catch(() => setUser(null))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }

    return () => window.removeEventListener("auth:logout", onLogout);
  }, []);

  const login = useCallback(async (email, password) => {
    const d = await api("/auth/login/", {
      method: "POST",
      body: { email, password },
      auth: false,
    });

    tokenStore.set({
      access: d.access,
      refresh: d.refresh,
    });

    setUser(d.user);
  }, []);

  const register = useCallback(async (payload) => {
    const d = await api("/auth/register/", {
      method: "POST",
      body: payload,
      auth: false,
    });

    tokenStore.set({
      access: d.access,
      refresh: d.refresh,
    });

    setUser(d.user);
  }, []);

  const updateAvatar = useCallback(async (formData) => {
    setUser(await api("/auth/me/avatar/", { method: "POST", body: formData }));
  }, []);

  const removeAvatar = useCallback(async () => {
    setUser(await api("/auth/me/avatar/", { method: "DELETE" }));
  }, []);

  const logout = useCallback(async () => {
    const t = tokenStore.get();
    let serverRevoked = true;

    try {
      if (t?.refresh) {
        await api("/auth/logout/", {
          method: "POST",
          body: { refresh: t.refresh },
          auth: false,
        });
      }
    } catch {
      serverRevoked = false;
    } finally {
      tokenStore.clear();
      setUser(null);
    }

    return { serverRevoked };
  }, []);

  const updateProfile = useCallback(async (patch) => {
    setUser(await api("/auth/me/", {
      method: "PATCH",
      body: patch,
    }));
  }, []);

  return (
    <Ctx.Provider
      value={{
        user,
        loading,
        login,
        register,
        logout,
        updateProfile,
        updateAvatar,
        removeAvatar,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
