import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    try {
      const d = await api("/auth/password/reset/confirm/", {
        method: "POST", auth: false,
        body: { uid: params.get("uid"), token: params.get("token"), new_password: password },
      });
      setMsg(d.detail);
    } catch (err) { setError(err.message); }
  };

  return (
    <form className="card" onSubmit={submit}>
      <h1>Nouveau mot de passe</h1>
      {msg && <p className="ok">{msg} <Link to="/login">Se connecter</Link></p>}
      {error && <p className="error">{error}</p>}
      <input type="password" placeholder="Nouveau mot de passe" required value={password}
             onChange={(e) => setPassword(e.target.value)} />
      <button>Valider</button>
    </form>
  );
}
