import { useState } from "react";
import { Link } from "react-router-dom";
import AuditTable, { Pager } from "../components/AuditTable.jsx";
import { useAudit } from "../useAudit.js";

export default function Activity() {
  const [page, setPage] = useState(1);
  const { data, error, loading } = useAudit("/audit/me/", {}, page, 15);

  return (
    <div className="card xwide">
      <header>
        <h1>Mon activité</h1>
        <Link to="/">← Profil</Link>
      </header>
      <p>Connexions et actions récentes sur votre compte. Si vous ne reconnaissez pas une entrée, changez votre mot de passe.</p>
      {error && <p className="error">{error}</p>}
      {loading && !data ? <p>Chargement…</p> : data && <AuditTable rows={data.results} showUser={false} />}
      <Pager data={data} page={page} setPage={setPage} />
    </div>
  );
}
