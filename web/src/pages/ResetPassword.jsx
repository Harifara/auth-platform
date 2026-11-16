import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { useNotification } from "../NotificationContext.jsx";
import AuthLayout from "../components/AuthLayout.jsx";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const { notify } = useNotification();

  const uid = params.get("uid");
  const token = params.get("token");

  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [busy, setBusy] = useState(false);

  const linkValid = Boolean(uid && token);

  useEffect(() => {
    if (!linkValid) {
      notify({
        type: "error",
        title: "Lien invalide !",
        message:
          "Le lien de réinitialisation est incomplet ou invalide. Veuillez demander un nouveau lien.",
      });
    }
  }, [linkValid, notify]);

  const submit = async (e) => {
    e.preventDefault();

    if (!linkValid) {
      notify({
        type: "error",
        title: "Lien invalide !",
        message: "Veuillez demander un nouveau lien de réinitialisation.",
      });
      return;
    }

    setBusy(true);

    try {
      const d = await api("/auth/password/reset/confirm/", {
        method: "POST",
        auth: false,
        body: {
          uid,
          token,
          new_password: password,
        },
      });

      setCompleted(true);
      setPassword("");

      notify({
        type: "success",
        title: "Mot de passe réinitialisé !",
        message:
          d.detail || "Votre mot de passe a été modifié avec succès. Vous pouvez maintenant vous connecter.",
      });
    } catch (err) {
      notify({
        type: "error",
        title: "Réinitialisation impossible !",
        message:
          err.message || "Le lien est invalide ou expiré. Impossible de modifier le mot de passe.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="SÉCURISATION DU COMPTE"
      title="Nouveau mot de passe"
      description="Choisissez un nouveau mot de passe pour retrouver l'accès à votre compte."
      footer={
        <>
          Vous avez déjà un accès ?
          {" "}<Link to="/login">Se connecter</Link>
        </>
      }
    >
      {!linkValid ? (
        <div className="form-alert error">
          Le lien de réinitialisation est incomplet.
          <p>
            <Link to="/forgot-password">Demander un nouveau lien</Link>
          </p>
        </div>
      ) : completed ? (
        <div className="auth-hint">
          Votre mot de passe a été modifié.
          <p>
            <Link to="/login">Se connecter maintenant</Link>
          </p>
        </div>
      ) : (
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="reset-password">Nouveau mot de passe</label>

          <div className="password-field">
            <input
              id="reset-password"
              type={showPassword ? "text" : "password"}
              placeholder="Votre nouveau mot de passe"
              autoComplete="new-password"
              minLength={8}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? "Masquer" : "Afficher"}
            </button>
          </div>

          <p className="auth-hint">
            Choisissez un mot de passe d'au moins 8 caractères.
          </p>

          <button className="auth-submit" disabled={busy}>
            {busy ? "Modification en cours..." : "Modifier mon mot de passe"}
            {!busy && <span>→</span>}
          </button>
        </form>
      )}
    </AuthLayout>
  );
}
