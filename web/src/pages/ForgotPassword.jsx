import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const d = await api("/auth/password/reset/", { method: "POST", body: { email }, auth: false });
      setMsg(d.detail);
    } catch (err) { setError(err.message); }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h1>Mot de passe oublié</h1>
      {msg && <p className="ok">{msg}</p>}
      {error && <p className="error">{error}</p>}
      <input type="email" placeholder="Email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <button>Envoyer le lien</button>
      <p><Link to="/login">Retour</Link></p>
    </form>
  );
}
