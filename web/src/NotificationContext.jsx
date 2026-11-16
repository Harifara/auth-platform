import {
  createContext,
  useCallback,
  useContext,
  useState,
} from "react";

const NotificationContext = createContext(null);

const NOTIFICATION_TYPES = {
  success: {
    icon: "✓",
    defaultTitle: "Opération réussie !",
  },
  error: {
    icon: "✕",
    defaultTitle: "Une erreur est survenue !",
  },
  warning: {
    icon: "!",
    defaultTitle: "Attention !",
  },
  info: {
    icon: "i",
    defaultTitle: "Information",
  },
};

export function NotificationProvider({ children }) {
  const [notification, setNotification] = useState(null);

  const notify = useCallback(({
    type = "info",
    title,
    message,
  }) => {
    setNotification({
      type: NOTIFICATION_TYPES[type] ? type : "info",
      title,
      message,
    });
  }, []);

  const closeNotification = useCallback(() => {
    setNotification(null);
  }, []);

  const config = notification
    ? NOTIFICATION_TYPES[notification.type]
    : null;

  return (
    <NotificationContext.Provider value={{ notify }}>
      {children}

      {notification && (
        <div className="notification-overlay">
          <section
            className={`notification-card notification-${notification.type}`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="notification-title"
            aria-describedby="notification-message"
          >
            <div className="notification-symbol" aria-hidden="true">
              {config.icon}
            </div>

            <h2 id="notification-title">
              {notification.title || config.defaultTitle}
            </h2>

            <p id="notification-message">
              {notification.message}
            </p>

            <button
              type="button"
              className="notification-button"
              onClick={closeNotification}
              autoFocus
            >
              OK
            </button>
          </section>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const context = useContext(NotificationContext);

  if (!context) {
    throw new Error(
      "useNotification doit être utilisé dans NotificationProvider."
    );
  }

  return context;
}
