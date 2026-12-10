import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { useNotification } from "../NotificationContext.jsx";
import AuthLayout from "../components/AuthLayout.jsx";

export default function Login() {
  const { login } = useAuth();
  const { notify } = useNotification();

  const [form, setForm] = useState({ email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);

    try {
      await login(form.email.trim(), form.password);

      notify({
        type: "success",
        title: "Connexion réussie !",
        message: "Bienvenue dans votre espace personnel.",
      });
    } catch (err) {
      notify({
        type: "error",
        title: "Échec de connexion !",
        message:
          err.status === 401
            ? "Adresse e-mail ou mot de passe incorrect."
            : err.message || "Une erreur est survenue pendant la connexion.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="BON RETOUR"
      title="Connexion"
      description="Connectez-vous à votre espace personnel."
      footer={
        <>
          Vous n'avez pas encore de compte ?
          {" "}<Link to="/register">Créer un compte</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor="login-email">Adresse e-mail</label>
        <input
          id="login-email"
          type="email"
          placeholder="nom@exemple.com"
          autoComplete="email"
          required
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />

        <div className="password-label-row">
          <label htmlFor="login-password">Mot de passe</label>
          <Link to="/forgot-password">Mot de passe oublié ?</Link>
        </div>

        <div className="password-field">
          <input
            id="login-password"
            type={showPassword ? "text" : "password"}
            placeholder="Votre mot de passe"
            autoComplete="current-password"
            required
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          <button
            type="button"
            className="password-toggle"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? "Masquer" : "Afficher"}
          </button>
        </div>

        <button className="auth-submit" disabled={busy}>
          {busy ? "Connexion en cours..." : "Se connecter"}
          {!busy && <span>→</span>}
        </button>

        <Link to="/" className="auth-publications-link">
          <span aria-hidden="true">▣</span>
          Consulter les publications de l’ECART
          <span aria-hidden="true">→</span>
        </Link>

        <a
          className="auth-publications-link auth-download-app-link"
          href="https://github.com/Harifara/auth-platform/releases/latest/download/ECART.apk"
          target="_blank"
          rel="noreferrer"
        >
          <span aria-hidden="true">↓</span>
          Télécharger l’application Android (APK)
          <span aria-hidden="true">↗</span>
        </a>
      </form>
    </AuthLayout>
  );
}
