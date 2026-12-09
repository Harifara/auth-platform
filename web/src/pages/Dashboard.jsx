import { Link, Navigate } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

const STATUS = {
  pending: {
    label: "En attente de validation",
    description:
      "Votre inscription a bien été reçue. Un administrateur doit encore examiner votre compte.",
    className: "pending",
    icon: "◷",
  },
  approved: {
    label: "Compte approuvé",
    description:
      "Votre compte est actif. Vous pouvez accéder aux fonctionnalités autorisées.",
    className: "approved",
    icon: "✓",
  },
  rejected: {
    label: "Compte refusé",
    description:
      "Votre compte n'a pas été approuvé. Contactez l'administrateur pour obtenir des informations.",
    className: "rejected",
    icon: "!",
  },
  suspended: {
    label: "Compte suspendu",
    description:
      "L'accès aux fonctionnalités est suspendu. Contactez l'administrateur.",
    className: "rejected",
    icon: "!",
  },
};

const ROLE_LABELS = {
  user: "Utilisateur",
  manager: "Gestionnaire",
  admin: "Administrateur",
};

export default function Dashboard() {
  const { user } = useAuth();

  const status = STATUS[user?.account_status] || STATUS.pending;
  const approved = user?.account_status === "approved";
  const emailVerified = Boolean(user?.is_email_verified);
  const canUseStock = user?.is_superuser || user?.service_code === "stock";
  if (approved && !user?.is_superuser && user?.service_code === "stock") return <Navigate to="/stock" replace />;

  return (
    <div className="dashboard">
      <section className="welcome-section">
        <div className="welcome-copy">
          <span className="eyebrow">VOTRE ESPACE PERSONNEL</span>

          <h1>
            Bonjour, {user?.full_name || "Bienvenue"} !
          </h1>

          <p>
            Retrouvez ici les informations essentielles et l'état de votre compte.
          </p>
        </div>

        <div className="welcome-symbol" aria-hidden="true">
          ✦
        </div>
      </section>

      {canUseStock && <section className="mobile-download-card" aria-labelledby="mobile-download-title">
        <div className="mobile-download-copy">
          <span className="eyebrow">APPLICATION ANDROID</span>
          <h2 id="mobile-download-title">Emportez votre gestion de stock partout</h2>
          <p>Téléchargez l'application ECART pour Android et connectez-vous avec votre compte Auth Platform.</p>
          <small>Fichier APK • Android • Téléchargement depuis GitHub Releases</small>
        </div>
        <a
          className="mobile-download-button"
          href="https://github.com/Harifara/auth-platform/releases/latest/download/ECART.apk"
          aria-label="Télécharger l'application ECART pour Android au format APK"
        >
          <span aria-hidden="true">↓</span>
          Télécharger l'APK
        </a>
      </section>}

      <section className={`status-card ${status.className}`}>
        <div className="status-icon" aria-hidden="true">
          {status.icon}
        </div>

        <div className="status-content">
          <span className="eyebrow">ÉTAT DE VOTRE COMPTE</span>
          <h2>{status.label}</h2>
          <p>{status.description}</p>
        </div>

        <span className={`status-indicator status-indicator-${status.className}`}>
          {status.className === "approved" ? "Actif" : "Information"}
        </span>
      </section>

      <section className="dashboard-section">
        <div className="dashboard-section-heading">
          <div>
            <span className="section-kicker">APERÇU</span>
            <h2>Informations du compte</h2>
            <p>Les informations principales de votre espace personnel.</p>
          </div>
        </div>

        <div className="dashboard-grid">
          <article className="info-card">
            <span className="info-icon" aria-hidden="true">◎</span>
            <span className="info-label">Adresse e-mail</span>
            <strong>{user?.email || "Non renseignée"}</strong>
            <small>
              {emailVerified ? "Adresse confirmée" : "Adresse à confirmer"}
            </small>
          </article>

          <article className="info-card">
            <span className="info-icon" aria-hidden="true">♙</span>
            <span className="info-label">Type de compte</span>
            <strong>{ROLE_LABELS[user?.role] || "Utilisateur"}</strong>
            <small>Rôle attribué à votre compte</small>
          </article>

          <article className="info-card">
            <span className="info-icon" aria-hidden="true">▣</span>
            <span className="info-label">Profil personnel</span>
            <strong>Mes informations</strong>
            <small>Consultez et modifiez vos informations personnelles.</small>
            <Link to="/profile" className="text-link">
              Gérer mon profil <span aria-hidden="true">→</span>
            </Link>
          </article>

          {approved && canUseStock && (
            <article className="info-card">
              <span className="info-icon" aria-hidden="true">▦</span>
              <span className="info-label">Gestion métier</span>
              <strong>Gestion de stock</strong>
              <small>Organisations, produits, entrepôts et inventaires.</small>
              <Link to="/stock" className="text-link">Ouvrir la gestion de stock <span aria-hidden="true">→</span></Link>
            </article>
          )}

          {approved && (
            <article className="info-card">
              <span className="info-icon" aria-hidden="true">◷</span>
              <span className="info-label">Sécurité</span>
              <strong>Historique d'activité</strong>
              <small>Consultez vos connexions et les actions effectuées.</small>
              <Link to="/activity" className="text-link">
                Consulter l'historique <span aria-hidden="true">→</span>
              </Link>
            </article>
          )}
        </div>
      </section>

      {!emailVerified && (
        <section className="notice-card">
          <div className="notice-heading">
            <span className="notice-symbol" aria-hidden="true">✉</span>
            <strong>Confirmation de votre adresse e-mail</strong>
          </div>

          <p>
            Votre adresse e-mail n'est pas encore confirmée. Consultez votre
            boîte de réception ou demandez un nouvel e-mail de confirmation
            depuis votre profil.
          </p>

          <Link to="/profile" className="text-link">
            Vérifier mon profil <span aria-hidden="true">→</span>
          </Link>
        </section>
      )}

      {!approved && (
        <section className="dashboard-help">
          <div className="dashboard-help-icon" aria-hidden="true">i</div>
          <div>
            <strong>Besoin d'aide ?</strong>
            <p>
              Si vous avez des questions concernant votre compte, contactez
              l'administrateur de la plateforme.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}
