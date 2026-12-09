import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, NetworkError } from "./api";

/**
 * GET avec cache local : en ligne -> réseau + mise à jour du cache,
 * hors ligne -> dernière valeur en cache. À utiliser pour vos futures données métier.
 */
export async function cachedGet<T>(path: string): Promise<{ data: T | null; fromCache: boolean }> {
  const key = `cache:${path}`;
  try {
    const data = await api<T>(path);
    await AsyncStorage.setItem(key, JSON.stringify(data));
    return { data, fromCache: false };
  } catch (e) {
    if (e instanceof NetworkError) {
      const raw = await AsyncStorage.getItem(key);
      return { data: raw ? (JSON.parse(raw) as T) : null, fromCache: true };
    }
    throw e;
  }
}
