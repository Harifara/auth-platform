import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * false -> l'animation s'affiche à CHAQUE ouverture de l'app.
 * true  -> elle ne s'affiche qu'au tout premier démarrage après l'installation.
 */
export const SPLASH_ONLY_FIRST_LAUNCH = false;

const KEY = "app.splashSeen";

export async function shouldShowSplash(): Promise<boolean> {
  if (!SPLASH_ONLY_FIRST_LAUNCH) return true;
  return !(await AsyncStorage.getItem(KEY));
}

export async function markSplashSeen() {
  await AsyncStorage.setItem(KEY, "1");
}
