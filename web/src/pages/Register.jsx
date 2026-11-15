import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

export default function Register() {
  const { register } = useAuth();
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { await register(form); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h1>Créer un compte</h1>
      {error && <p className="error">{error}</p>}
      <input placeholder="Nom complet" value={form.full_name} onChange={set("full_name")} />
      <input type="email" placeholder="Email" required value={form.email} onChange={set("email")} />
      <input placeholder="Téléphone" value={form.phone} onChange={set("phone")} />
      <input type="password" placeholder="Mot de passe (8 caractères min.)" required value={form.password} onChange={set("password")} />
      <button disabled={busy}>{busy ? "Création…" : "S'inscrire"}</button>
      <p>Déjà inscrit ? <Link to="/login">Se connecter</Link></p>
    </form>
  );
}
