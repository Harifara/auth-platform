
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

export type AccountStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "suspended";

export type Tokens = {
  access: string;
  refresh: string;
};

export type User = {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  avatar_url?: string;
  role: string;
  account_status?: AccountStatus;
  is_email_verified: boolean;
  is_superuser?: boolean;
  organization_id?: string | null;
  service_code?: string;
  date_joined: string;
};

export type OfflineCredential = {
  email: string;
  salt: string;
  hash: string;
};

const TOKENS = "auth.tokens";
const USER = "auth.user";
const OFFLINE_CREDENTIAL = "auth.offline_credential";

export const storage = {
  async getTokens(): Promise<Tokens | null> {
    const raw = await SecureStore.getItemAsync(TOKENS);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  },

  async setTokens(tokens: Tokens): Promise<void> {
    await SecureStore.setItemAsync(TOKENS, JSON.stringify(tokens));
  },

  async getUser(): Promise<User | null> {
    const raw = await AsyncStorage.getItem(USER);
    return raw ? (JSON.parse(raw) as User) : null;
  },

  async setUser(user: User): Promise<void> {
    await AsyncStorage.setItem(USER, JSON.stringify(user));
  },

  async getOfflineCredential(): Promise<OfflineCredential | null> {
    const raw = await SecureStore.getItemAsync(OFFLINE_CREDENTIAL);
    return raw ? (JSON.parse(raw) as OfflineCredential) : null;
  },

  async setOfflineCredential(
    credential: OfflineCredential
  ): Promise<void> {
    await SecureStore.setItemAsync(
      OFFLINE_CREDENTIAL,
      JSON.stringify(credential)
    );
  },

  async clearSession(): Promise<void> {
    await SecureStore.deleteItemAsync(TOKENS);
  },

  async clear(): Promise<void> {
    await SecureStore.deleteItemAsync(TOKENS);
    await SecureStore.deleteItemAsync(OFFLINE_CREDENTIAL);
    await AsyncStorage.removeItem(USER);
  },
};
