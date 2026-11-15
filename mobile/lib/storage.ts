import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

export type Tokens = { access: string; refresh: string };
export type User = {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: string;
  is_email_verified: boolean;
  date_joined: string;
};

const TOKENS = "auth.tokens";
const USER = "auth.user";

export const storage = {
  async getTokens(): Promise<Tokens | null> {
    const raw = await SecureStore.getItemAsync(TOKENS);
    return raw ? (JSON.parse(raw) as Tokens) : null;
  },
  async setTokens(t: Tokens) {
    await SecureStore.setItemAsync(TOKENS, JSON.stringify(t));
  },
  async getUser(): Promise<User | null> {
    const raw = await AsyncStorage.getItem(USER);
    return raw ? (JSON.parse(raw) as User) : null;
  },
  async setUser(u: User) {
    await AsyncStorage.setItem(USER, JSON.stringify(u));
  },
  async clear() {
    await SecureStore.deleteItemAsync(TOKENS);
    await AsyncStorage.removeItem(USER);
  },
};
