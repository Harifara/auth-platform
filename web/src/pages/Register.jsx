import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";
import { useNotification } from "../NotificationContext.jsx";
import AuthLayout from "../components/AuthLayout.jsx";

export default function Register() {
  const { register } = useAuth();
  const { notify } = useNotification();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: "",
  });

  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const set = (key) => (e) =>
    setForm({ ...form, [key]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);

    try {
      await register(form);

      notify({
        type: "success",
        title: "Inscription réussie !",
        message:
          "Votre compte a été créé. Il est maintenant en attente de validation par un administrateur.",
      });
    } catch (err) {
      notify({
        type: "error",
        title: "Échec de l'inscription !",
        message:
          err.message || "Impossible de créer votre compte. Veuillez réessayer.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="REJOIGNEZ-NOUS"
      title="Créer votre compte"
      description="Renseignez vos informations pour créer votre espace personnel."
      footer={
        <>
          Vous avez déjà un compte ?
          {" "}<Link to="/login">Se connecter</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={submit}>
        <label htmlFor="register-name">Nom complet</label>
        <input
          id="register-name"
          placeholder="Votre nom complet"
          autoComplete="name"
          required
          value={form.full_name}
          onChange={set("full_name")}
        />

        <label htmlFor="register-email">Adresse e-mail</label>
        <input
          id="register-email"
          type="email"
          placeholder="nom@exemple.com"
          autoComplete="email"
          required
          value={form.email}
          onChange={set("email")}
        />

        <label htmlFor="register-phone">Téléphone</label>
        <input
          id="register-phone"
          type="tel"
          placeholder="Votre numéro de téléphone"
          autoComplete="tel"
          value={form.phone}
          onChange={set("phone")}
        />

        <label htmlFor="register-password">Mot de passe</label>
        <div className="password-field">
          <input
            id="register-password"
            type={showPassword ? "text" : "password"}
            placeholder="8 caractères minimum"
            autoComplete="new-password"
            minLength={8}
            required
            value={form.password}
            onChange={set("password")}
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
          Après votre inscription, votre compte sera soumis à validation.
        </p>

        <button className="auth-submit" disabled={busy}>
          {busy ? "Création en cours..." : "Créer mon compte"}
          {!busy && <span>→</span>}
        </button>
      </form>
    </AuthLayout>
  );
}
