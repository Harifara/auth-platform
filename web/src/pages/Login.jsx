import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../AuthContext.jsx";

export default function Login() {
  const { login } = useAuth();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try { await login(form.email, form.password); }
    catch (err) { setError(err.status === 401 ? "Email ou mot de passe incorrect." : err.message); }
    finally { setBusy(false); }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h1>Connexion</h1>
      {error && <p className="error">{error}</p>}
      <input type="email" placeholder="Email" required value={form.email}
             onChange={(e) => setForm({ ...form, email: e.target.value })} />
      <input type="password" placeholder="Mot de passe" required value={form.password}
             onChange={(e) => setForm({ ...form, password: e.target.value })} />
      <button disabled={busy}>{busy ? "Connexion…" : "Se connecter"}</button>
      <p><Link to="/forgot-password">Mot de passe oublié ?</Link></p>
      <p>Pas de compte ? <Link to="/register">Créer un compte</Link></p>
    </form>
  );
}
