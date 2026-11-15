import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const [state, setState] = useState("Vérification…");

  useEffect(() => {
    api("/auth/email/verify/", { method: "POST", auth: false, body: { token: params.get("token") } })
      .then((d) => setState(d.detail))
      .catch((e) => setState(e.message));
  }, [params]);

  return (
    <div className="card">
      <h1>Confirmation d'email</h1>
      <p>{state}</p>
      <Link to="/">Continuer</Link>
    </div>
  );
}
