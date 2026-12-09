
import NetInfo from "@react-native-community/netinfo";
import { getRandomBytesAsync } from "expo-crypto";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

import { pbkdf2Async } from "@noble/hashes/pbkdf2.js";
import { sha256 } from "@noble/hashes/sha2.js";

import {
  api,
  NetworkError,
  setSessionExpiredHandler,
} from "../lib/api";

import {
  storage,
  User,
  OfflineCredential,
} from "../lib/storage";

type RegisterPayload = {
  email: string;
  password: string;
  full_name?: string;
  phone?: string;
};

type AuthResponse = {
  access: string;
  refresh: string;
  user: User;
};

type AuthState = {
  user: User | null;
  loading: boolean;
  online: boolean;
  offlineMode: boolean;
  needsOnlineReauth: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => Promise<void>;
  syncProfile: () => Promise<void>;
  updateAvatar: (uri: string, mimeType: string) => Promise<void>;
  removeAvatar: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

export const useAuth = () => {
  const context = useContext(Ctx);

  if (!context) {
    throw new Error("useAuth doit être utilisé dans AuthProvider.");
  }

  return context;
};

// Conversion UTF-8 compatible React Native.
function utf8Bytes(value: string): Uint8Array {
  const encoded = encodeURIComponent(value);
  const bytes: number[] = [];

  for (let i = 0; i < encoded.length; i++) {
    if (encoded[i] === "%") {
      bytes.push(parseInt(encoded.substring(i + 1, i + 3), 16));
      i += 2;
    } else {
      bytes.push(encoded.charCodeAt(i));
    }
  }

  return new Uint8Array(bytes);
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);

  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }

  return bytes;
}

async function createOfflineCredential(
  email: string,
  password: string
): Promise<OfflineCredential> {
  const salt = await getRandomBytesAsync(16);

  const hash = await pbkdf2Async(
    sha256,
    utf8Bytes(password),
    salt,
    {
      c: 210000,
      dkLen: 32,
    }
  );

  return {
    email: email.trim().toLowerCase(),
    salt: toHex(salt),
    hash: toHex(hash),
  };
}

async function verifyOfflinePassword(
  credential: OfflineCredential,
  password: string
): Promise<boolean> {
  const salt = fromHex(credential.salt);

  const calculated = await pbkdf2Async(
    sha256,
    utf8Bytes(password),
    salt,
    {
      c: 210000,
      dkLen: 32,
    }
  );

  const expected = fromHex(credential.hash);

  if (calculated.length !== expected.length) {
    return false;
  }

  let difference = 0;

  for (let i = 0; i < calculated.length; i++) {
    difference |= calculated[i] ^ expected[i];
  }

  return difference === 0;
}

export function AuthProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState(true);
  const [offlineMode, setOfflineMode] = useState(false);

  const userRef = useRef<User | null>(null);
  const offlineModeRef = useRef(false);

  userRef.current = user;
  offlineModeRef.current = offlineMode;

  // Synchronisation du profil uniquement avec une session serveur.
  const syncProfile = useCallback(async () => {
    if (!userRef.current || offlineModeRef.current) return;

    const tokens = await storage.getTokens();
    if (!tokens) return;

    try {
      const profile = await api<User>("/auth/me/");

      await storage.setUser(profile);
      userRef.current = profile;
      setUser(profile);
    } catch (error) {
      if (!(error instanceof NetworkError)) {
        console.warn("Synchronisation du profil impossible :", error);
      }
    }
  }, []);

  // Restauration de la session au démarrage.
  useEffect(() => {
    let mounted = true;

    setSessionExpiredHandler(() => {
      if (mounted) {
        userRef.current = null;
        setUser(null);
        setOfflineMode(false);
      }
    });

    const restoreSession = async () => {
      try {
        const [tokens, cachedUser] = await Promise.all([
          storage.getTokens(),
          storage.getUser(),
        ]);

        if (!mounted) return;

        if (tokens && cachedUser) {
          userRef.current = cachedUser;
          setUser(cachedUser);
          setLoading(false);

          void syncProfile();
        } else {
          if (tokens && !cachedUser) {
            await storage.clearSession();
          }

          setLoading(false);
        }
      } catch (error) {
        console.warn("Restauration de session :", error);

        if (mounted) {
          setLoading(false);
        }
      }
    };

    void restoreSession();

    return () => {
      mounted = false;
    };
  }, [syncProfile]);

  // Surveillance de la connexion Internet.
  useEffect(() => {
    return NetInfo.addEventListener((state) => {
      const connected =
        !!state.isConnected &&
        state.isInternetReachable !== false;

      setOnline(connected);

      if (connected && userRef.current && !offlineModeRef.current) {
        void syncProfile();
      }
    });
  }, [syncProfile]);

  const updateAvatar = useCallback(async (uri: string, mimeType: string) => {
    if (offlineModeRef.current) throw new Error("Une connexion Internet est nécessaire pour modifier la photo.");
    const form = new FormData();
    const extension = mimeType === "image/png" ? "png" : mimeType === "image/webp" ? "webp" : "jpg";
    form.append("avatar", { uri, name: `avatar.${extension}`, type: mimeType } as any);
    const profile = await api<User>("/auth/me/avatar/", { method: "POST", body: form });
    await storage.setUser(profile);
    userRef.current = profile;
    setUser(profile);
  }, []);

  const removeAvatar = useCallback(async () => {
    if (offlineModeRef.current) throw new Error("Une connexion Internet est nécessaire pour supprimer la photo.");
    const profile = await api<User>("/auth/me/avatar/", { method: "DELETE" });
    await storage.setUser(profile);
    userRef.current = profile;
    setUser(profile);
  }, []);

  // Enregistrement de la session et du vérificateur hors ligne.
  const persist = async (
    data: AuthResponse,
    email: string,
    password: string
  ) => {
    const credential = await createOfflineCredential(email, password);

    await storage.setTokens({
      access: data.access,
      refresh: data.refresh,
    });

    await storage.setUser(data.user);
    await storage.setOfflineCredential(credential);

    userRef.current = data.user;
    setUser(data.user);
    setOfflineMode(false);
  };

  // Connexion : serveur d'abord, puis mode hors ligne si nécessaire.
  const login = async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();

    try {
      const data = await api<AuthResponse>("/auth/login/", {
        method: "POST",
        body: {
          email: normalizedEmail,
          password,
        },
        auth: false,
      });

      await persist(data, normalizedEmail, password);
      return;
    } catch (error) {
      if (!(error instanceof NetworkError)) {
        throw error;
      }
    }

    // Pas de réseau : vérification locale.
    const [credential, cachedUser] = await Promise.all([
      storage.getOfflineCredential(),
      storage.getUser(),
    ]);

    if (!credential || !cachedUser) {
      throw new Error(
        "Aucune connexion hors ligne disponible. Connectez-vous d'abord avec Internet."
      );
    }

    if (credential.email !== normalizedEmail ||
        cachedUser.email.trim().toLowerCase() !== normalizedEmail) {
      throw new Error("Email ou mot de passe incorrect.");
    }

    if (
      cachedUser.account_status === "rejected" ||
      cachedUser.account_status === "suspended"
    ) {
      throw new Error(
        "Ce compte ne peut pas être utilisé hors ligne. Une vérification serveur est nécessaire."
      );
    }

    const valid = await verifyOfflinePassword(credential, password);

    if (!valid) {
      throw new Error("Email ou mot de passe incorrect.");
    }

    // Session locale uniquement : aucun jeton serveur n'est créé.
    await storage.clearSession();

    userRef.current = cachedUser;
    setUser(cachedUser);
    setOfflineMode(true);
  };

  // Création d'un compte : Internet obligatoire.
  const register = async (payload: RegisterPayload) => {
    const normalizedEmail = payload.email.trim().toLowerCase();

    const data = await api<AuthResponse>("/auth/register/", {
      method: "POST",
      body: {
        ...payload,
        email: normalizedEmail,
      },
      auth: false,
    });

    await persist(data, normalizedEmail, payload.password);
  };

  // Déconnexion : les informations locales sont conservées.
  const logout = async () => {
    const tokens = await storage.getTokens();

    try {
      if (tokens) {
        await api("/auth/logout/", {
          method: "POST",
          body: {
            refresh: tokens.refresh,
          },
          auth: false,
        });
      }
    } catch (error) {
      console.warn(
        "Révocation serveur non confirmée. Déconnexion locale maintenue.",
        error
      );
    }

    await storage.clearSession();

    userRef.current = null;
    setUser(null);
    setOfflineMode(false);
  };

  return (
    <Ctx.Provider
      value={{
        user,
        loading,
        online,
        offlineMode,
        needsOnlineReauth: offlineMode && online,
        login,
        register,
        logout,
        syncProfile,
        updateAvatar,
        removeAvatar,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
