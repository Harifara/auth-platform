import { Link } from "expo-router";
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Logo } from "../components/Logo";
import { Button, ErrorText, Input, Screen, Title } from "../lib/ui";

export default function Register() {
  const { register } = useAuth();
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (v: string) => setForm({ ...form, [k]: v });

  const submit = async () => {
    setBusy(true);
    setError("");
    try {
      await register({ ...form, email: form.email.trim() });
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <Logo width={190} />
      <Title>Créer un compte</Title>
      <ErrorText>{error}</ErrorText>
      <Input placeholder="Nom complet" autoCapitalize="words" value={form.full_name} onChangeText={set("full_name")} />
      <Input placeholder="Email" keyboardType="email-address" value={form.email} onChangeText={set("email")} />
      <Input placeholder="Téléphone" keyboardType="phone-pad" value={form.phone} onChangeText={set("phone")} />
      <Input placeholder="Mot de passe (8 caractères min.)" secureTextEntry value={form.password} onChangeText={set("password")} />
      <Button label={busy ? "Création…" : "S'inscrire"} onPress={submit} disabled={busy || !form.email || !form.password} />
      <Link href="/login" style={{ textAlign: "center", color: "#2563eb", marginTop: 8 }}>
        J'ai déjà un compte
      </Link>
    </Screen>
  );
}
