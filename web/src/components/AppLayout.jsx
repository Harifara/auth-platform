import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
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
  const location = useLocation();
  const [stockMenuOpen, setStockMenuOpen] = useState(location.pathname.startsWith("/stock"));
  const [signingOut, setSigningOut] = useState(false);

  const approved = user?.account_status === "approved";
  const isAdmin = user?.role === "admin" || user?.is_superuser;
  const canUseStock = user?.is_superuser || user?.service_code === "stock";

  const serviceLabels = {
    stock: "Gestion de stock",
    finance: "Finance",
    hr: "Ressources humaines",
    administration: "Administration",
    publication: "Publication",
  };
  const serviceLabel = user?.is_superuser
    ? "Tous les services"
    : serviceLabels[user?.service_code] || "Espace personnel";
  const pageTitles = [
    ["/stock/products", "Produits"],
    ["/stock/warehouses", "Entrepôts"],
    ["/stock/inventory", "Stocks"],
    ["/stock/expiry", "Péremption"],
    ["/stock/movements", "Mouvements"],
    ["/stock/members", "Membres"],
    ["/stock", "Tableau de bord"],
    ["/profile", "Mon profil"],
    ["/activity", "Mon activité"],
    ["/audit", "Journal d'audit"],
    ["/users", "Gestion des utilisateurs"],
    ["/publication", "Gestion des publications"],
    ["/workspace", "Tableau de bord"],
  ];
  const pageTitle = pageTitles.find(([path]) =>
    path === "/" ? location.pathname === "/" : location.pathname === path
  )?.[1] || "Espace de travail";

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
    { to: "/workspace", label: "Tableau de bord", icon: "▦", end: true },
    { to: "/profile", label: "Mon profil", icon: "◉" },
    ...(approved && (user?.is_superuser || user?.service_code === "publication")
      ? [{ to: "/publication", label: "Publications", icon: "▤" }]
      : []),
    ...(approved
      ? [
          { to: "/activity", label: "Mon activité", icon: "◷" },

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
          <img className="app-brand-logo" src="/ecart-logo.png" alt="Logo ECART" />
          <div className="brand-text">
            <strong>E.C.A.R.T</strong>
            <small>Plateforme de gestion</small>
          </div>
        </div>

        <div className="side-label">ESPACE DE TRAVAIL</div>

        <nav className="side-nav" aria-label="Navigation principale">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) => isActive ? "side-link active" : "side-link"}
            >
              <span className="side-icon" aria-hidden="true">{link.icon}</span>
              <span>{link.label}</span>
            </NavLink>
          ))}
          {approved && canUseStock && (
            <div className="service-menu">
              <button
                type="button"
                className={location.pathname.startsWith("/stock") ? "side-link service-menu-trigger active" : "side-link service-menu-trigger"}
                aria-expanded={stockMenuOpen}
                onClick={() => setStockMenuOpen((open) => !open)}
              >
                <span className="side-icon" aria-hidden="true">▦</span>
                <span>Stock</span>
                <span className="service-menu-chevron" aria-hidden="true">{stockMenuOpen ? "⌄" : "›"}</span>
              </button>
              {stockMenuOpen && (
                <div className="service-submenu">
                  <NavLink end to="/stock" className={({isActive}) => isActive ? "service-sub-link active" : "service-sub-link"}>
                    <span>Vue d'ensemble</span>
                  </NavLink>
                  <NavLink to="/stock/products" className={({isActive}) => isActive ? "service-sub-link active" : "service-sub-link"}>Produits</NavLink>
                  <NavLink to="/stock/warehouses" className={({isActive}) => isActive ? "service-sub-link active" : "service-sub-link"}>Entrepôts</NavLink>
                  <NavLink to="/stock/inventory" className={({isActive}) => isActive ? "service-sub-link active" : "service-sub-link"}>Stocks</NavLink>
                  <NavLink to="/stock/expiry" className={({isActive}) => isActive ? "service-sub-link active" : "service-sub-link"}>Péremption</NavLink>
                  <NavLink to="/stock/movements" className={({isActive}) => isActive ? "service-sub-link active" : "service-sub-link"}>Mouvements</NavLink>
                  <NavLink to="/stock/members" className={({isActive}) => isActive ? "service-sub-link active" : "service-sub-link"}>Membres</NavLink>
                </div>
              )}
            </div>
          )}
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
            <span className="topbar-label">{serviceLabel.toLocaleUpperCase("fr-FR")}</span>
            <strong>{pageTitle}</strong>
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
