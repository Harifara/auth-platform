import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { useNotification } from "../NotificationContext.jsx";

const ROLE_LABELS = {
  user: "Utilisateur",
  manager: "Gestionnaire",
  admin: "Administrateur",
};

const STATUS_LABELS = {
  pending: "En attente",
  approved: "Approuvé",
  rejected: "Refusé",
  suspended: "Suspendu",
};

export default function AppLayout() {
  const { user, logout } = useAuth();
  const { notify } = useNotification();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const approved = user?.account_status === "approved";
  const isAdmin = user?.role === "admin" || user?.is_superuser;
  const canUseStock = user?.is_superuser || user?.service_code === "stock";

  const signOut = async () => {
    if (signingOut) return;

    setSigningOut(true);

    try {
      const result = await logout();

      navigate("/login", { replace: true });

      if (result.serverRevoked) {
        notify({
          type: "success",
          title: "Déconnexion réussie !",
          message: "Votre session a été fermée correctement.",
        });
      } else {
        notify({
          type: "warning",
          title: "Déconnexion locale effectuée",
          message:
            "Votre session locale est fermée, mais le serveur n'a pas confirmé la révocation du jeton.",
        });
      }
    } catch {
      notify({
        type: "error",
        title: "Erreur de déconnexion !",
        message: "Une erreur inattendue est survenue pendant la déconnexion.",
      });
    } finally {
      setSigningOut(false);
    }
  };

  const links = [
    { to: "/", label: "Tableau de bord", icon: "▦", end: true },
    { to: "/profile", label: "Mon profil", icon: "◉" },
    ...(approved
      ? [
          { to: "/activity", label: "Mon activité", icon: "◷" },
          ...(canUseStock ? [
      { to: "/stock", label: "Vue d'ensemble", icon: "▦", end: true },
      { to: "/stock/products", label: "Produits", icon: "▣", stockSub: true },
      { to: "/stock/warehouses", label: "Entrepôts", icon: "▤", stockSub: true },
      { to: "/stock/inventory", label: "Stocks", icon: "▥", stockSub: true },
      { to: "/stock/expiry", label: "Péremption", icon: "◷", stockSub: true },
      { to: "/stock/movements", label: "Mouvements", icon: "⇄", stockSub: true },
      { to: "/stock/members", label: "Membres", icon: "♙", stockSub: true },
    ] : []),
        ]
      : []),
    ...(approved && isAdmin
      ? [
          { to: "/audit", label: "Journal d'audit", icon: "▤" },
          { to: "/users", label: "Gestion des utilisateurs", icon: "♙" },
        ]
      : []),
  ];

  const initial = (user?.full_name || user?.email || "U")
    .charAt(0)
    .toUpperCase();

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">A</div>
          <div className="brand-text">
            <strong>AUTH PLATFORM</strong>
            <small>Gestion des comptes</small>
          </div>
        </div>

        <div className="side-label">MENU PRINCIPAL</div>

        <nav className="side-nav" aria-label="Navigation principale">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                isActive ? (link.stockSub ? "side-link stock-sub-link active" : "side-link active") : (link.stockSub ? "side-link stock-sub-link" : "side-link")
              }
            >
              <span className="side-icon" aria-hidden="true">
                {link.icon}
              </span>
              <span>{link.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-user">
            <div className="avatar">{user?.avatar_url ? <img src={user.avatar_url} alt="Photo de profil" /> : initial}</div>

            <div className="sidebar-user-info">
              <strong>{user?.full_name || "Utilisateur"}</strong>
              <small>{user?.is_superuser ? "Superadministrateur" : (ROLE_LABELS[user?.role] || "Compte")}</small>
            </div>
          </div>

          <button
            className="logout-button"
            type="button"
            onClick={signOut}
            disabled={signingOut}
          >
            <span aria-hidden="true">↪</span>
            {signingOut ? "Déconnexion..." : "Déconnexion"}
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-heading">
            <span className="topbar-label">ESPACE PERSONNEL</span>
            <strong>Bienvenue sur Auth Platform</strong>
          </div>

          <div className="topbar-actions">
            <a
              className="android-download-link"
              href="https://github.com/Harifara/auth-platform/releases/download/mobile-1/ECART.apk"
              aria-label="Télécharger l'application Android ECART"
              title="Télécharger ECART pour Android"
            >
              <span aria-hidden="true">↓</span>
              <span className="android-download-label">Télécharger Android</span>
            </a>
          </div>

          <div className="topbar-account">
            <span
              className={`account-status-dot ${approved ? "is-approved" : "is-pending"}`}
            />
            <span className="topbar-email">{user?.email}</span>
            <span className={`topbar-status status-${user?.account_status}`}>
              {STATUS_LABELS[user?.account_status] || "Compte"}
            </span>
          </div>
        </header>

        <div className="page-content">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
