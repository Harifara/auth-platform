import { useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { useAuth } from "../context/AuthContext";
import { useNotification } from "../context/NotificationContext";
import { cachedGet } from "../lib/cache";
import { Screen } from "../lib/ui";
import { Logo } from "../components/Logo";

type Entry = {
  id: string;
  created_at: string;
  action_label: string;
  success: boolean;
  client?: string;
};

type ActivityResponse = {
  results: Entry[];
};

const GREEN = "#15803D";
const DARK_GREEN = "#14532D";

const STATUS: Record<
  string,
  {
    title: string;
    description: string;
    color: string;
    background: string;
    symbol: string;
  }
> = {
  pending: {
    title: "En attente de validation",
    description:
      "Votre compte attend encore la validation d'un administrateur.",
    color: "#92400e",
    background: "#fef3c7",
    symbol: "◷",
  },
  approved: {
    title: "Compte approuvé",
    description:
      "Votre compte est actif. Vous pouvez utiliser les fonctionnalités autorisées.",
    color: "#166534",
    background: "#dcfce7",
    symbol: "✓",
  },
  rejected: {
    title: "Compte refusé",
    description:
      "Votre compte n'a pas été approuvé. Veuillez contacter l'administration.",
    color: "#991b1b",
    background: "#fee2e2",
    symbol: "!",
  },
  suspended: {
    title: "Compte suspendu",
    description:
      "L'accès à votre compte est actuellement suspendu.",
    color: "#991b1b",
    background: "#fee2e2",
    symbol: "!",
  },
};

const ROLE_LABELS: Record<string, string> = {
  user: "Utilisateur",
  manager: "Gestionnaire",
  admin: "Administrateur",
};

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("fr-FR", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function InfoRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue} selectable>
        {value || "Non renseigné"}
      </Text>
    </View>
  );
}

function SectionTitle({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  return (
    <View style={styles.sectionHeading}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {subtitle ? (
        <Text style={styles.sectionSubtitle}>{subtitle}</Text>
      ) : null}
    </View>
  );
}

export default function Home() {
  const router = useRouter();
  const { user, online, logout, syncProfile } = useAuth();
  const { notify } = useNotification();

  const [entries, setEntries] = useState<Entry[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState("");
  const [fromCache, setFromCache] = useState(false);

  const status = user?.account_status ?? "pending";
  const statusInfo = STATUS[status] ?? STATUS.pending;
  const isApproved = status === "approved";
  const canUseStock = Boolean(user?.is_superuser || user?.service_code === "stock");

  const loadActivity = useCallback(async () => {
    if (!user || !isApproved) {
      setEntries([]);
      setActivityLoading(false);
      return;
    }

    setActivityLoading(true);
    setActivityError("");

    try {
      const result = await cachedGet<ActivityResponse>(
        "/audit/me/?page_size=10"
      );

      setEntries(result.data?.results ?? []);
      setFromCache(result.fromCache);
    } catch (error: any) {
      setActivityError(
        error?.message ||
          "Impossible de charger l'historique d'activité."
      );
    } finally {
      setActivityLoading(false);
    }
  }, [user?.id, isApproved]);

  useEffect(() => {
    void loadActivity();
  }, [loadActivity, online]);

  if (!user) return null;

  const roleLabel = ROLE_LABELS[user.role] ?? user.role;

  const refreshDashboard = async () => {
    await syncProfile();
    await loadActivity();
  };

  return (
    <Screen>
      <View style={styles.container}>
        {/* EN-TÊTE ECART */}
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.logoContainer}>
              <Logo width={112} />
            </View>

            <View
              style={[
                styles.connectionBadge,
                {
                  backgroundColor: online
                    ? "rgba(220,252,231,0.16)"
                    : "rgba(254,243,199,0.18)",
                },
              ]}
            >
              <View
                style={[
                  styles.connectionDot,
                  {
                    backgroundColor: online
                      ? "#86efac"
                      : "#fbbf24",
                  },
                ]}
              />
              <Text style={styles.connectionText}>
                {online ? "En ligne" : "Hors ligne"}
              </Text>
            </View>
          </View>

          <View style={styles.welcomeBlock}>
            <Text style={styles.heroEyebrow}>
              ESPACE PERSONNEL
            </Text>

            <Text style={styles.welcomeTitle}>
              Bonjour,
            </Text>

            <Text style={styles.userName} numberOfLines={2}>
              {user.full_name || user.email}
            </Text>

            <Text style={styles.welcomeDescription}>
              Bienvenue dans votre espace ECART.
              Retrouvez ici les informations de votre compte.
            </Text>
          </View>

          <View style={styles.heroFooter}>
            <Text style={styles.heroFooterText}>
              Votre espace sécurisé
            </Text>
            <Text style={styles.heroFooterSymbol}>✦</Text>
          </View>
        </View>

        {/* STATUT DU COMPTE */}
        <View style={styles.section}>
          <SectionTitle
            title="État de votre compte"
            subtitle="Situation actuelle de votre accès"
          />

          <View style={styles.statusCard}>
            <View
              style={[
                styles.statusIcon,
                { backgroundColor: statusInfo.background },
              ]}
            >
              <Text
                style={[
                  styles.statusIconText,
                  { color: statusInfo.color },
                ]}
              >
                {statusInfo.symbol}
              </Text>
            </View>

            <View style={styles.statusContent}>
              <Text
                style={[
                  styles.statusTitle,
                  { color: statusInfo.color },
                ]}
              >
                {statusInfo.title}
              </Text>
              <Text style={styles.statusDescription}>
                {statusInfo.description}
              </Text>
            </View>
          </View>
        </View>        {/* INFORMATIONS DU COMPTE */}
        <View style={styles.section}>
          <SectionTitle
            title="Mon compte"
            subtitle="Consultez vos informations personnelles"
          />

          <Pressable
            style={({ pressed }) => [
              styles.accountCard,
              pressed && styles.pressedButton,
            ]}
            accessibilityRole="button"
            onPress={() => router.push("/account")}
          >
            <View style={styles.accountAvatar}>
              {user.avatar_url ? (
                <Image source={{ uri: user.avatar_url }} style={styles.accountAvatarImage} />
              ) : (
                <Text style={styles.accountAvatarText}>
                  {(user.full_name || user.email || "U").trim().charAt(0).toUpperCase()}
                </Text>
              )}
            </View>

            <View style={styles.accountCardContent}>
              <Text style={styles.accountCardTitle}>
                Informations du compte
              </Text>
              <Text style={styles.accountCardSubtitle}>
                Consultez vos informations personnelles
              </Text>
              <Text style={styles.accountCardName} numberOfLines={1}>
                {user.full_name || user.email}
              </Text>
            </View>

            <Text style={styles.accountArrow}>›</Text>
          </Pressable>
        </View>


{isApproved && canUseStock ? (
          <View style={styles.section}>
            <SectionTitle
              title="Gestion de stock"
              subtitle="Accédez à vos organisations, produits, entrepôts et mouvements."
            />
            <Pressable
              style={({ pressed }) => [
                styles.primaryButton,
                pressed && styles.pressedButton,
              ]}
              onPress={() => router.push("/stock")}
              accessibilityRole="button"
            >
              <Text style={styles.buttonSymbol}>▦</Text>
              <Text style={styles.primaryButtonText}>Ouvrir la gestion de stock</Text>
            </Pressable>
          </View>
  
  
        ) : null}

        {/* ACTIVITÉS RÉCENTES */}
        <View style={styles.section}>
          <View style={styles.activityHeader}>
            <SectionTitle
              title="Activités récentes"
              subtitle="Les dernières opérations de votre compte"
            />

            {fromCache && (
              <View style={styles.cacheBadge}>
                <Text style={styles.cacheLabel}>Hors ligne</Text>
              </View>
            )}
          </View>

          <View style={styles.card}>
            {!isApproved ? (
              <Text style={styles.mutedText}>
                L'historique sera disponible après l'approbation
                de votre compte.
              </Text>
            ) : activityLoading && entries.length === 0 ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator
                  size="small"
                  color={GREEN}
                />
                <Text style={styles.mutedText}>
                  Chargement de l'activité…
                </Text>
              </View>
            ) : activityError && entries.length === 0 ? (
              <Text style={styles.errorText}>
                {activityError}
              </Text>
            ) : entries.length === 0 ? (
              <Text style={styles.mutedText}>
                Aucune activité enregistrée pour le moment.
              </Text>
            ) : (
              <View style={styles.activityList}>
                {activityError ? (
                  <Text style={styles.warningText}>
                    Actualisation impossible. Les données
                    disponibles sont conservées.
                  </Text>
                ) : null}

                {entries.map((entry, index) => (
                  <View
                    key={entry.id}
                    style={styles.activityItem}
                  >
                    <View style={styles.timeline}>
                      <View
                        style={[
                          styles.activityDot,
                          {
                            backgroundColor: entry.success
                              ? "#16a34a"
                              : "#dc2626",
                          },
                        ]}
                      />
                      {index !== entries.length - 1 && (
                        <View style={styles.timelineLine} />
                      )}
                    </View>

                    <View style={styles.activityContent}>
                      <Text style={styles.activityTitle}>
                        {entry.action_label || "Opération"}
                      </Text>

                      <Text style={styles.activityDate}>
                        {formatDate(entry.created_at)}
                      </Text>

                      <Text style={styles.activityClient}>
                        {entry.client || "Application"}
                        {!entry.success ? " · Échec" : ""}
                      </Text>
                    </View>

                    <Text
                      style={[
                        styles.activityResult,
                        {
                          color: entry.success
                            ? "#15803d"
                            : "#b91c1c",
                        },
                      ]}
                    >
                      {entry.success ? "OK" : "Échec"}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        </View>

        {/* ACTIONS */}
        <View style={styles.section}>
          <SectionTitle
            title="Actions rapides"
            subtitle="Gérez votre session"
          />

          <Pressable
            style={({ pressed }) => [
              styles.primaryButton,
              (!online || activityLoading) &&
                styles.disabledButton,
              pressed && styles.pressedButton,
            ]}
            onPress={() => void refreshDashboard()}
            disabled={!online || activityLoading}
            accessibilityRole="button"
          >
            {activityLoading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.buttonSymbol}>↻</Text>
            )}
            <Text style={styles.primaryButtonText}>
              {activityLoading
                ? "Actualisation en cours…"
                : "Synchroniser mes données"}
            </Text>
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.logoutButton,
              pressed && styles.pressedButton,
            ]}
            onPress={() => {
              notify({
                type: "success",
                title: "Déconnexion réussie",
                message: "Vous avez été déconnecté de votre compte sur cet appareil.",
              });
              void logout();
            }}
            accessibilityRole="button"
          >
            <Text style={styles.logoutSymbol}>↪</Text>
            <Text style={styles.logoutButtonText}>
              Se déconnecter
            </Text>
          </Pressable>
        </View>

        {!online && (
          <View style={styles.offlineNotice}>
            <Text style={styles.offlineSymbol}>ⓘ</Text>
            <Text style={styles.offlineText}>
              Vous consultez les informations enregistrées
              sur cet appareil. La synchronisation reprendra
              lorsque la connexion Internet sera rétablie.
            </Text>
          </View>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerBrand}>ECART</Text>
          <Text style={styles.footerText}>
            Espace sécurisé · Application mobile
          </Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
    paddingBottom: 24,
  },

  hero: {
    backgroundColor: DARK_GREEN,
    borderRadius: 22,
    padding: 17,
    gap: 15,
    overflow: "hidden",
  },
  heroTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  logoContainer: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 5,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  connectionBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 30,
  },
  connectionDot: {
    width: 8,
    height: 8,
    borderRadius: 5,
  },
  connectionText: {
    color: "#ffffff",
    fontSize: 11,
    fontWeight: "700",
  },
  welcomeBlock: {
    gap: 6,
  },
  heroEyebrow: {
    color: "#bbf7d0",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
  },
  welcomeTitle: {
    color: "#d1fae5",
    fontSize: 18,
    marginTop: 8,
  },
  userName: {
    color: "#ffffff",
    fontSize: 24,
    lineHeight: 30,
    fontWeight: "800",
  },
  welcomeDescription: {
    color: "#d1d5db",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 5,
  },
  heroFooter: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.15)",
    paddingTop: 13,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  heroFooterText: {
    color: "#bbf7d0",
    fontSize: 11,
    fontWeight: "600",
  },
  heroFooterSymbol: {
    color: "#86efac",
    fontSize: 17,
  },

  section: {
    gap: 12,
  },
  sectionHeading: {
    gap: 4,
  },
  sectionTitle: {
    color: "#0f172a",
    fontSize: 16,
    fontWeight: "800",
  },
  sectionSubtitle: {
    color: "#64748b",
    fontSize: 12,
    lineHeight: 18,
  },
  sectionTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sectionIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: "#dcfce7",
    alignItems: "center",
    justifyContent: "center",
  },
  sectionIconText: {
    color: GREEN,
    fontSize: 12,
  },

  statusCard: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e5eee7",
    borderRadius: 17,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },
  statusIcon: {
    width: 45,
    height: 45,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  statusIconText: {
    fontSize: 24,
    fontWeight: "800",
  },
  statusContent: {
    flex: 1,
    gap: 5,
  },
  statusTitle: {
    fontSize: 15,
    fontWeight: "800",
  },
  statusDescription: {
    color: "#64748b",
    fontSize: 12,
    lineHeight: 18,
  },

  card: {
    backgroundColor: "#ffffff",
    borderRadius: 17,
    borderWidth: 1,
    borderColor: "#e5eee7",
    padding: 14,
    gap: 15,
  },
  profileIdentity: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 49,
    height: 49,
    borderRadius: 16,
    backgroundColor: "#dcfce7",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: GREEN,
    fontSize: 21,
    fontWeight: "800",
  },
  profileIdentityText: {
    flex: 1,
    gap: 4,
  },
  profileName: {
    color: "#0f172a",
    fontSize: 15,
    fontWeight: "800",
  },
  profileRole: {
    color: "#64748b",
    fontSize: 12,
  },
  cardDivider: {
    height: 1,
    backgroundColor: "#edf2ee",
  },
  infoRow: {
    gap: 5,
    borderBottomWidth: 1,
    borderBottomColor: "#f1f5f9",
    paddingBottom: 11,
  },
  infoLabel: {
    color: "#94a3b8",
    fontSize: 11,
    fontWeight: "600",
  },
  infoValue: {
    color: "#1e293b",
    fontSize: 13,
    fontWeight: "700",
  },
  verificationLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  verificationDot: {
    width: 7,
    height: 7,
    borderRadius: 5,
  },
  verificationText: {
    fontSize: 12,
    fontWeight: "700",
  },
  warningBox: {
    backgroundColor: "#fffbeb",
    padding: 12,
    borderRadius: 11,
  },
  warningText: {
    color: "#92400e",
    fontSize: 12,
    lineHeight: 18,
  },

  accountCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#dce9df",
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    elevation: 2,
    shadowColor: "#0b3017",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  accountAvatar: {
    width: 55,
    height: 55,
    borderRadius: 18,
    backgroundColor: "#dcfce7",
    alignItems: "center",
    justifyContent: "center",
  },
  accountAvatarImage: { width: "100%", height: "100%", borderRadius: 22 },
  accountAvatarText: {
    color: "#14532D",
    fontSize: 23,
    fontWeight: "900",
  },
  accountCardContent: {
    flex: 1,
    gap: 4,
  },
  accountCardTitle: {
    color: "#0f172a",
    fontSize: 14,
    fontWeight: "800",
  },
  accountCardSubtitle: {
    color: "#64748b",
    fontSize: 11,
    lineHeight: 16,
  },
  accountCardName: {
    color: "#166534",
    fontSize: 11,
    fontWeight: "700",
    marginTop: 3,
  },
  accountArrow: {
    color: "#14532D",
    fontSize: 30,
    fontWeight: "500",
  },
  activityHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  cacheBadge: {
    backgroundColor: "#f1f5f9",
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  cacheLabel: {
    color: "#475569",
    fontSize: 10,
    fontWeight: "700",
  },
  activityList: {
    gap: 17,
  },
  activityItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  timeline: {
    alignItems: "center",
    width: 12,
    alignSelf: "stretch",
  },
  activityDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 4,
  },
  timelineLine: {
    width: 1,
    flex: 1,
    minHeight: 22,
    backgroundColor: "#e2e8f0",
    marginTop: 4,
  },
  activityContent: {
    flex: 1,
    gap: 4,
  },
  activityTitle: {
    color: "#1e293b",
    fontSize: 13,
    fontWeight: "700",
  },
  activityDate: {
    color: "#64748b",
    fontSize: 11,
  },
  activityClient: {
    color: "#94a3b8",
    fontSize: 11,
  },
  activityResult: {
    fontSize: 10,
    fontWeight: "800",
  },
  mutedText: {
    color: "#64748b",
    fontSize: 12,
    lineHeight: 19,
  },
  loadingBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
  },
  errorText: {
    color: "#b91c1c",
    fontSize: 12,
    lineHeight: 19,
  },

  primaryButton: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: GREEN,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 16,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "800",
  },
  buttonSymbol: {
    color: "#ffffff",
    fontSize: 22,
    fontWeight: "700",
  },
  disabledButton: {
    opacity: 0.5,
  },
  logoutButton: {
    minHeight: 50,
    borderRadius: 14,
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#fecaca",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  logoutSymbol: {
    color: "#b91c1c",
    fontSize: 20,
  },
  logoutButtonText: {
    color: "#b91c1c",
    fontSize: 13,
    fontWeight: "800",
  },
  pressedButton: {
    opacity: 0.75,
  },

  offlineNotice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    borderRadius: 13,
    padding: 13,
  },
  offlineSymbol: {
    color: "#92400e",
    fontSize: 17,
    fontWeight: "800",
  },
  offlineText: {
    flex: 1,
    color: "#92400e",
    fontSize: 11,
    lineHeight: 18,
  },
  footer: {
    alignItems: "center",
    paddingTop: 4,
    gap: 4,
  },
  footerBrand: {
    color: GREEN,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 2,
  },
  footerText: {
    color: "#94a3b8",
    fontSize: 10,
  },
});
