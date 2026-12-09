import { Link } from "react-router-dom";

export default function AuthLayout({ eyebrow, title, description, children, footer }) {
  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <div className="auth-brand">
          <img className="auth-brand-logo" src="/ecart-logo.png" alt="Logo ECART" />
          <div>
            <strong>E.C.A.R.T</strong>
            <span>SECURE ACCOUNT MANAGEMENT</span>
          </div>
        </div>

        <div className="auth-presentation">
          <span className="auth-kicker">PLATEFORME DE GESTION</span>
          <h1>Une gestion des accès simple, fiable et sécurisée.</h1>
          <p>
            Gérez votre compte, suivez vos activités et accédez à votre espace
            de travail depuis une interface centralisée.
          </p>

          <div className="auth-feature">
            <span>✓</span>
            <div>
              <strong>Accès sécurisé</strong>
              <small>Protection et contrôle des comptes</small>
            </div>
          </div>

          <div className="auth-feature">
            <span>✓</span>
            <div>
              <strong>Suivi des activités</strong>
              <small>Historique et traçabilité des connexions</small>
            </div>
          </div>
        </div>

        <div className="auth-brand-footer">
          AUTH PLATFORM · Gestion des comptes
        </div>
      </section>

      <section className="auth-form-panel">
        <div className="auth-form-container">
          <Link to="/login" className="auth-mobile-brand">
            <img src="/ecart-logo.png" alt="Logo ECART" /> E.C.A.R.T
          </Link>

          <div className="auth-heading">
            <span>{eyebrow}</span>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>

          {children}

          {footer && <div className="auth-footer">{footer}</div>}
        </div>
      </section>
    </main>
  );
}
