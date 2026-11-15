import { Link } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../lib/api";
import { Logo } from "../components/Logo";
import { Button, ErrorText, Input, Screen, Title } from "../lib/ui";

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await login(email.trim(), password);
    } catch (e: any) {
      setError(e instanceof ApiError && e.status === 401 ? "Email ou mot de passe incorrect." : e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Logo width={190} />
      <Title>Connexion</Title>
      <Text style={{ color: "#6b7280" }}>
        Internet est nécessaire pour la première connexion. Ensuite, l'application fonctionne hors ligne.
      </Text>
      <ErrorText>{error}</ErrorText>
      <Input placeholder="Email" keyboardType="email-address" value={email} onChangeText={setEmail} />
      <Input placeholder="Mot de passe" secureTextEntry value={password} onChangeText={setPassword} />
      <Button label={busy ? "Connexion…" : "Se connecter"} onPress={submit} disabled={busy || !email || !password} />
      <Link href="/register" style={{ textAlign: "center", color: "#2563eb", marginTop: 8 }}>
        Créer un compte
      </Link>
    </Screen>
  );
}
