import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useNotification } from "../NotificationContext.jsx";
import AuthLayout from "../components/AuthLayout.jsx";

export default function ForgotPassword() {
  const { notify } = useNotification();

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);

    try {
      const d = await api("/auth/password/reset/", {
        method: "POST",
        body: { email: email.trim() },
        auth: false,
      });

      notify({
        type: "success",
        title: "Demande prise en compte !",
        message:
          d.detail ||
          "Si cette adresse existe, un lien de réinitialisation sera envoyé.",
      });
    } catch (err) {
      notify({
        type: "error",
        title: "Échec de l'envoi !",
        message: err.message || "Une erreur est survenue lors de la demande.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="RÉCUPÉRATION DU COMPTE"
      title="Mot de passe oublié ?"
      description="Indiquez votre adresse e-mail pour recevoir les instructions de réinitialisation."
      footer={
        <>
          Vous vous souvenez de votre mot de passe ?
          {" "}<Link to="/login">Retour à la connexion</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor="forgot-email">Adresse e-mail</label>
        <input
          id="forgot-email"
          type="email"
          placeholder="nom@exemple.com"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />

        <p className="auth-hint">
          Vous recevrez un lien sécurisé si cette adresse est associée à un compte.
        </p>

        <button className="auth-submit" disabled={busy}>
          {busy ? "Envoi en cours..." : "Envoyer les instructions"}
          {!busy && <span>→</span>}
        </button>
      </form>
    </AuthLayout>
  );
}
