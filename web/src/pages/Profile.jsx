import { useState } from "react";
import { Link } from "react-router-dom";
import { api, tokenStore } from "../api.js";
import { useAuth } from "../AuthContext.jsx";

export default function Profile() {
  const { user, logout, updateProfile } = useAuth();
  const [profile, setProfile] = useState({ full_name: user.full_name, phone: user.phone });
  const [pwd, setPwd] = useState({ old_password: "", new_password: "" });
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const run = (fn, ok) => async (e) => {
    e.preventDefault();
    setMsg(""); setError("");
    try { await fn(); setMsg(ok); } catch (err) { setError(err.message); }
  };

  return (
    <div className="card wide">
      <header>
        <h1>Mon profil</h1>
        <nav className="nav">
          <Link to="/activity">Mon activité</Link>
          {user.role === "admin" && <Link to="/audit">Journal d'audit</Link>}
          <button className="secondary" onClick={logout}>Déconnexion</button>
        </nav>
      </header>
      <p><strong>{user.email}</strong> · rôle : {user.role}
        {!user.is_email_verified && <>
          {" "}· <em>email non confirmé</em>{" "}
          <button className="link" onClick={() => api("/auth/email/resend/", { method: "POST" }).then(() => setMsg("Email de confirmation envoyé."))}>
            renvoyer
          </button></>}
      </p>
      {msg && <p className="ok">{msg}</p>}
      {error && <p className="error">{error}</p>}

      <form onSubmit={run(() => updateProfile(profile), "Profil mis à jour.")}>
        <h2>Informations</h2>
        <input placeholder="Nom complet" value={profile.full_name}
               onChange={(e) => setProfile({ ...profile, full_name: e.target.value })} />
        <input placeholder="Téléphone" value={profile.phone}
               onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
        <button>Enregistrer</button>
      </form>

      <form onSubmit={run(async () => {
        const t = await api("/auth/password/change/", { method: "POST", body: pwd });
        tokenStore.set(t);
        setPwd({ old_password: "", new_password: "" });
      }, "Mot de passe modifié (les autres appareils ont été déconnectés).")}>
        <h2>Changer le mot de passe</h2>
        <input type="password" placeholder="Mot de passe actuel" required value={pwd.old_password}
               onChange={(e) => setPwd({ ...pwd, old_password: e.target.value })} />
        <input type="password" placeholder="Nouveau mot de passe" required value={pwd.new_password}
               onChange={(e) => setPwd({ ...pwd, new_password: e.target.value })} />
        <button>Modifier</button>
      </form>
    </div>
  );
}
