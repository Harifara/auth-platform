import * as SplashScreen from "expo-splash-screen";
import { Stack } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { SplashAnimation } from "../components/SplashAnimation";
import { AuthProvider, useAuth } from "../context/AuthContext";
import { NotificationProvider } from "../context/NotificationContext";
import { markSplashSeen, shouldShowSplash } from "../lib/splashPolicy";

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { user, loading } = useAuth();
  const [showSplash, setShowSplash] = useState<boolean | null>(null);

  useEffect(() => {
    shouldShowSplash().then(setShowSplash);
  }, []);

  useEffect(() => {
    if (showSplash !== null) SplashScreen.hideAsync();
  }, [showSplash]);

  if (showSplash === null) return null;

  return (
    <View style={{ flex: 1, backgroundColor: "#fff" }}>
      {!loading && (
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={!!user}>
            <Stack.Screen name="index" />
            <Stack.Screen name="account" />
            <Stack.Protected guard={!!user && (user.is_superuser || user.service_code === "stock")}>
              <Stack.Screen name="stock" />
            </Stack.Protected>
          </Stack.Protected>
          <Stack.Protected guard={!user}>
            <Stack.Screen name="login" />
            <Stack.Screen name="register" />
          </Stack.Protected>
        </Stack>
      )}
      {showSplash && (
        <SplashAnimation onFinish={() => { markSplashSeen(); setShowSplash(false); }} />
      )}
    </View>
  );
}

export default function RootLayout() {
  return (
    <NotificationProvider>
      <AuthProvider>
        <RootNavigator />
      </AuthProvider>
    </NotificationProvider>
  );
}
