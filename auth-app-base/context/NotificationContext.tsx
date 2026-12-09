import {
  createContext,
  useCallback,
  useContext,
  useState,
} from "react";

import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

export type NotificationType =
  | "success"
  | "error"
  | "warning"
  | "info";

type NotificationData = {
  type: NotificationType;
  title: string;
  message: string;
};

type NotificationContextType = {
  notify: (data: NotificationData) => void;
  closeNotification: () => void;
};

const NotificationContext =
  createContext<NotificationContextType | null>(null);

const DEFAULT_TITLES: Record<NotificationType, string> = {
  success: "Succès",
  error: "Erreur",
  warning: "Attention",
  info: "Information",
};

const COLORS: Record<
  NotificationType,
  { background: string; color: string; symbol: string }
> = {
  success: {
    background: "#dcfce7",
    color: "#166534",
    symbol: "✓",
  },
  error: {
    background: "#fee2e2",
    color: "#991b1b",
    symbol: "✕",
  },
  warning: {
    background: "#fef3c7",
    color: "#92400e",
    symbol: "!",
  },
  info: {
    background: "#dbeafe",
    color: "#1e40af",
    symbol: "i",
  },
};

export function useNotification() {
  const context = useContext(NotificationContext);

  if (!context) {
    throw new Error(
      "useNotification doit être utilisé dans NotificationProvider."
    );
  }

  return context;
}

export function NotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [notification, setNotification] =
    useState<NotificationData | null>(null);

  const notify = useCallback((data: NotificationData) => {
    setNotification({
      ...data,
      title: data.title || DEFAULT_TITLES[data.type],
    });
  }, []);

  const closeNotification = useCallback(() => {
    setNotification(null);
  }, []);

  const appearance = notification
    ? COLORS[notification.type]
    : COLORS.info;

  return (
    <NotificationContext.Provider
      value={{ notify, closeNotification }}
    >
      {children}

      <Modal
        visible={!!notification}
        transparent
        animationType="fade"
        onRequestClose={closeNotification}
        statusBarTranslucent
      >
        <View style={styles.overlay}>
          <View style={styles.dialog}>
            <View
              style={[
                styles.symbol,
                { backgroundColor: appearance.background },
              ]}
            >
              <Text
                style={[
                  styles.symbolText,
                  { color: appearance.color },
                ]}
              >
                {appearance.symbol}
              </Text>
            </View>

            <Text style={styles.title}>
              {notification?.title}
            </Text>

            <Text style={styles.message}>
              {notification?.message}
            </Text>

            <Pressable
              onPress={closeNotification}
              style={styles.button}
              accessibilityRole="button"
              accessibilityLabel="Fermer la notification"
            >
              <Text style={styles.buttonText}>Compris</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </NotificationContext.Provider>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  dialog: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
    gap: 14,
  },
  symbol: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: "center",
    justifyContent: "center",
  },
  symbolText: {
    fontSize: 26,
    fontWeight: "800",
  },
  title: {
    color: "#0f172a",
    fontSize: 20,
    fontWeight: "800",
    textAlign: "center",
  },
  message: {
    color: "#475569",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  button: {
    width: "100%",
    backgroundColor: "#166534",
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 4,
  },
  buttonText: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
  },
});
