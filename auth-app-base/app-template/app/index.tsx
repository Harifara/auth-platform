import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useAuth } from "../context/AuthContext";
import { cachedGet } from "../lib/cache";
import { Button, Screen, Title } from "../lib/ui";

type Entry = { id: string; created_at: string; action_label: string; success: boolean; client: string };

export default function Home() {
  const { user, online, logout, syncProfile } = useAuth();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [fromCache, setFromCache] = useState(false);

  // Activité récente du compte : lue en cache quand il n'y a pas de réseau.
  useEffect(() => {
    if (!user) return;
    cachedGet<{ results: Entry[] }>("/audit/me/?page_size=10")
      .then((r) => {
        setEntries(r.data?.results ?? []);
        setFromCache(r.fromCache);
      })
      .catch(() => {});
  }, [user, online]);

  if (!user) return null;

  return (
    <Screen>
      <Title>Bonjour {user.full_name || user.email}</Title>
      <View style={{ padding: 10, borderRadius: 8, backgroundColor: online ? "#d1fae5" : "#fef3c7" }}>
        <Text>{online ? "● En ligne" : "● Hors ligne — vos données locales restent disponibles"}</Text>
      </View>
      <Text>Email : {user.email}</Text>
      <Text>Rôle : {user.role}</Text>
      {user.phone ? <Text>Téléphone : {user.phone}</Text> : null}
      {!user.is_email_verified && <Text style={{ color: "#b45309" }}>Email non confirmé</Text>}

      <Text style={{ fontWeight: "700", marginTop: 12 }}>
        Mon activité récente{fromCache ? " (données en cache)" : ""}
      </Text>
      {entries.length === 0 ? (
        <Text style={{ color: "#6b7280" }}>Aucune activité à afficher.</Text>
      ) : (
        entries.map((e) => (
          <Text key={e.id} style={{ color: e.success ? "#111827" : "#b91c1c" }}>
            {new Date(e.created_at).toLocaleString("fr-FR")} · {e.action_label}
            {e.success ? "" : " (échec)"} · {e.client}
          </Text>
        ))
      )}

      <Button label="Synchroniser" onPress={syncProfile} disabled={!online} secondary />
      <Button label="Se déconnecter" onPress={logout} />
    </Screen>
  );
}
