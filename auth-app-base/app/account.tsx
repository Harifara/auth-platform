import { Link } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAuth } from "../context/AuthContext";
import { Screen } from "../lib/ui";

const GREEN = "#14532D";
const DARK_GREEN = "#0B3017";

const ROLE_LABELS: Record<string, string> = {
  user: "Utilisateur",
  manager: "Gestionnaire",
  admin: "Administrateur",
};

const STATUS: Record<string, { label: string; color: string; background: string }> = {
  pending: {
    label: "En attente de validation",
    color: "#92400e",
    background: "#fef3c7",
  },
  approved: {
    label: "Compte approuvé",
    color: "#166534",
    background: "#dcfce7",
  },
  rejected: {
    label: "Compte refusé",
    color: "#991b1b",
    background: "#fee2e2",
  },
  suspended: {
    label: "Compte suspendu",
    color: "#991b1b",
    background: "#fee2e2",
  },
};

function formatDate(value?: string) {
  if (!value) return "Non renseignée";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleDateString("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function InformationRow({
  symbol,
  label,
  value,
}: {
  symbol: string;
  label: string;
  value: string;
}) {
  return (
    <View style={styles.informationRow}>
      <View style={styles.rowIcon}>
        <Text style={styles.rowIconText}>{symbol}</Text>
      </View>

      <View style={styles.rowContent}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue} selectable>
          {value || "Non renseigné"}
        </Text>
      </View>
    </View>
  );
}

export default function Account() {
  const { user, updateAvatar, removeAvatar } = useAuth();
  const [avatarBusy, setAvatarBusy] = useState(false);

  if (!user) return null;

  const chooseAvatar = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Autorisation requise", "Autorisez ECART à accéder à vos photos pour choisir une image.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.85,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    const mimeType = asset.mimeType || "image/jpeg";
    if (!["image/jpeg", "image/png", "image/webp"].includes(mimeType)) {
      Alert.alert("Format non accepté", "Utilisez une image JPG, PNG ou WEBP.");
      return;
    }
    setAvatarBusy(true);
    try {
      await updateAvatar(asset.uri, mimeType);
      Alert.alert("Photo mise à jour", "Votre photo de profil a été enregistrée.");
    } catch (error: any) {
      Alert.alert("Envoi impossible", error?.message || "Impossible d'enregistrer la photo.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const deleteAvatar = async () => {
    setAvatarBusy(true);
    try {
      await removeAvatar();
      Alert.alert("Photo supprimée", "Votre photo de profil a été supprimée.");
    } catch (error: any) {
      Alert.alert("Suppression impossible", error?.message || "Impossible de supprimer la photo.");
    } finally {
      setAvatarBusy(false);
    }
  };

  const status = STATUS[user.account_status ?? "pending"] ?? STATUS.pending;
  const role = ROLE_LABELS[user.role] ?? user.role;
  const initial = (user.full_name || user.email || "U")
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <Screen>
      <View style={styles.container}>
        <View style={styles.header}>
          <Link href="/" asChild>
            <Pressable
              style={styles.backButton}
              accessibilityRole="button"
              accessibilityLabel="Retour à l'accueil"
            >
              <Text style={styles.backArrow}>‹</Text>
            </Pressable>
          </Link>

          <View style={styles.headerText}>
            <Text style={styles.headerTitle}>Informations du compte</Text>
            <Text style={styles.headerSubtitle}>Votre espace personnel ECART</Text>
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.profileHeader}>
            <View style={styles.avatar}>
              {user.avatar_url ? (
                <Image source={{ uri: user.avatar_url }} style={styles.avatarImage} />
              ) : (
                <Text style={styles.avatarText}>{initial}</Text>
              )}
            </View>
            <Pressable style={styles.avatarActionButton} onPress={chooseAvatar} disabled={avatarBusy}>
              <Text style={styles.avatarActionText}>{avatarBusy ? "En cours..." : user.avatar_url ? "Changer la photo" : "Ajouter une photo"}</Text>
            </Pressable>
            {user.avatar_url ? (
              <Pressable style={styles.avatarDeleteButton} onPress={deleteAvatar} disabled={avatarBusy}>
                <Text style={styles.avatarDeleteText}>Supprimer la photo</Text>
              </Pressable>
            ) : null}
            <Text style={styles.avatarHint}>JPG, PNG ou WEBP · 5 Mo maximum</Text>

            <Text style={styles.profileName}>
              {user.full_name || "Utilisateur"}
            </Text>

            <Text style={styles.profileEmail}>{user.email}</Text>

            <View style={styles.profileBadge}>
              <Text style={styles.profileBadgeText}>MON COMPTE ECART</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Détails personnels</Text>

            <InformationRow
              symbol="✉"
              label="Adresse e-mail"
              value={user.email}
            />

            <InformationRow
              symbol="☎"
              label="Numéro de téléphone"
              value={user.phone}
            />

            <InformationRow
              symbol="▦"
              label="Date d'inscription"
              value={formatDate(user.date_joined)}
            />

            <InformationRow
              symbol="◆"
              label="Rôle"
              value={role}
            />
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sécurité et validation</Text>

            <View style={styles.informationRow}>
              <View style={styles.rowIcon}>
                <Text style={styles.rowIconText}>✓</Text>
              </View>

              <View style={styles.rowContent}>
                <Text style={styles.rowLabel}>Vérification de l'e-mail</Text>
                <Text
                  style={[
                    styles.rowValue,
                    {
                      color: user.is_email_verified ? "#166534" : "#92400e",
                    },
                  ]}
                >
                  {user.is_email_verified
                    ? "Adresse vérifiée"
                    : "Adresse non vérifiée"}
                </Text>
              </View>
            </View>

            <View style={styles.statusContainer}>
              <Text style={styles.rowLabel}>Statut du compte</Text>
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: status.background },
                ]}
              >
                <Text style={[styles.statusText, { color: status.color }]}>
                  {status.label}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.securityNote}>
            <Text style={styles.securitySymbol}>ⓘ</Text>
            <Text style={styles.securityText}>
              Ces informations proviennent de votre compte ECART.
              Elles sont conservées sur cet appareil pour permettre
              la consultation hors ligne.
            </Text>
          </View>

          <Link href="/" asChild>
            <Pressable
              style={({ pressed }) => [
                styles.returnButton,
                pressed && { opacity: 0.8 },
              ]}
              accessibilityRole="button"
            >
              <Text style={styles.returnButtonText}>‹  Retour à l'accueil</Text>
            </Pressable>
          </Link>

          <Text style={styles.footer}>ECART · Espace personnel sécurisé</Text>
        </ScrollView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    gap: 15,
  },
  header: {
    backgroundColor: DARK_GREEN,
    borderRadius: 17,
    padding: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  backArrow: {
    color: "#ffffff",
    fontSize: 32,
    lineHeight: 36,
  },
  headerText: {
    flex: 1,
    gap: 3,
  },
  headerTitle: {
    color: "#ffffff",
    fontSize: 16,
    fontWeight: "800",
  },
  headerSubtitle: {
    color: "#bbf7d0",
    fontSize: 11,
  },
  scrollContent: {
    paddingBottom: 24,
    gap: 17,
  },
  profileHeader: {
    alignItems: "center",
    paddingVertical: 19,
    gap: 8,
  },
  avatar: {
    width: 104,
    height: 104,
    borderRadius: 36,
    backgroundColor: "#dcfce7",
    borderWidth: 4,
    borderColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
  },
  avatarActionButton: { backgroundColor: GREEN, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, marginTop: 5 },
  avatarActionText: { color: "#fff", fontSize: 12, fontWeight: "800" },
  avatarDeleteButton: { paddingHorizontal: 12, paddingVertical: 8 },
  avatarDeleteText: { color: "#b91c1c", fontSize: 11, fontWeight: "700" },
  avatarHint: { color: "#64748b", fontSize: 10 },
  avatarImage: {
    width: "100%",
    height: "100%",
    borderRadius: 32,
  },
  avatarText: {
    color: GREEN,
    fontSize: 43,
    fontWeight: "900",
  },
  profileName: {
    color: "#0f172a",
    fontSize: 21,
    fontWeight: "900",
    textAlign: "center",
  },
  profileEmail: {
    color: "#64748b",
    fontSize: 13,
    textAlign: "center",
  },
  profileBadge: {
    backgroundColor: "#dcfce7",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    marginTop: 3,
  },
  profileBadgeText: {
    color: GREEN,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  cardTitle: {
    color: "#0f172a",
    fontSize: 15,
    fontWeight: "900",
    paddingVertical: 13,
  },
  informationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
  },
  rowIcon: {
    width: 39,
    height: 39,
    borderRadius: 13,
    backgroundColor: "#ecfdf3",
    alignItems: "center",
    justifyContent: "center",
  },
  rowIconText: {
    color: GREEN,
    fontSize: 18,
    fontWeight: "800",
  },
  rowContent: {
    flex: 1,
    gap: 5,
  },
  rowLabel: {
    color: "#64748b",
    fontSize: 11,
    fontWeight: "600",
  },
  rowValue: {
    color: "#0f172a",
    fontSize: 13,
    fontWeight: "700",
  },
  statusContainer: {
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    paddingVertical: 14,
    gap: 9,
  },
  statusBadge: {
    alignSelf: "flex-start",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "800",
  },
  securityNote: {
    backgroundColor: "#fffbeb",
    borderRadius: 13,
    padding: 13,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },
  securitySymbol: {
    color: "#92400e",
    fontSize: 17,
  },
  securityText: {
    flex: 1,
    color: "#92400e",
    fontSize: 11,
    lineHeight: 18,
  },
  returnButton: {
    minHeight: 52,
    backgroundColor: GREEN,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  returnButtonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "800",
  },
  footer: {
    color: "#94a3b8",
    fontSize: 10,
    textAlign: "center",
    paddingVertical: 8,
  },
});
