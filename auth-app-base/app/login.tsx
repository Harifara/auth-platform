
import { Link } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";

import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";
import { ApiError, NetworkError } from "../lib/api";
import { Logo } from "../components/Logo";
import { Button, ErrorText, Input, Screen, Title } from "../lib/ui";

export default function Login() {
  const { login, online, offlineMode } = useAuth();
  const { notify } = useNotification();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError("");

    try {
      await login(email.trim(), password);

      notify({
        type: "success",
        title: online ? "Connexion réussie" : "Mode hors ligne activé",
        message: online
          ? "Votre compte est connecté au serveur."
          : "Votre compte est accessible sur cet appareil. La synchronisation nécessitera une reconnexion au serveur.",
      });
    } catch (e: any) {
      let message = e.message || "Une erreur est survenue.";

      if (e instanceof ApiError && e.status === 401) {
        message = "Email ou mot de passe incorrect.";
      } else if (e instanceof NetworkError) {
        message = "Connexion réseau indisponible. Réessayez.";
      }

      setError(message);

      notify({
        type: "error",
        title: "Connexion impossible",
        message,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Logo width={190} />

      <Title>Connexion</Title>

      <Text style={{ color: "#6b7280", textAlign: "center" }}>
        {online
          ? "Connectez-vous à votre compte. Vos identifiants seront également disponibles pour une prochaine utilisation hors ligne."
          : "Vous êtes hors ligne. Utilisez les identifiants d'un compte déjà connecté sur cet appareil."}
      </Text>

      <View
        style={{
          backgroundColor: online ? "#ecfdf5" : "#fff7ed",
          padding: 12,
          borderRadius: 10,
          marginVertical: 12,
        }}
      >
        <Text
          style={{
            color: online ? "#047857" : "#c2410c",
            textAlign: "center",
            fontWeight: "600",
          }}
        >
          {online ? "● Connexion Internet disponible" : "● Mode hors ligne"}
        </Text>
      </View>

      <ErrorText>{error}</ErrorText>

      <Input
        placeholder="Email"
        keyboardType="email-address"
        autoCapitalize="none"
        value={email}
        onChangeText={setEmail}
      />

      <Input
        placeholder="Mot de passe"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <Button
        label={busy ? "Connexion…" : online ? "Se connecter" : "Accéder hors ligne"}
        onPress={submit}
        disabled={busy || !email.trim() || !password}
      />

      <Link
        href="/register"
        style={{
          textAlign: "center",
          color: "#2563eb",
          marginTop: 16,
        }}
      >
        Créer un compte
      </Link>
    </Screen>
  );
}
