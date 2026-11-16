import { useState } from "react";
import { Link } from "react-router-dom";
import AuditTable, { Pager } from "../components/AuditTable.jsx";
import { useAudit } from "../useAudit.js";

export default function Activity() {
  const [page, setPage] = useState(1);
  const { data, error, loading } = useAudit("/audit/me/", {}, page, 15);

  return (
    <div className="activity-page">
      <header className="page-header">
        <div>
          <span className="page-eyebrow">SÉCURITÉ ET TRAÇABILITÉ</span>
          <h1>Mon activité</h1>
          <p>
            Consultez l'historique de vos connexions et des actions effectuées
            sur votre compte.
          </p>
        </div>

        <Link to="/profile" className="secondary activity-profile-link">
          Mon profil
        </Link>
      </header>

      <section className="activity-security-note">
        <span className="activity-note-icon">i</span>
        <div>
          <strong>Surveillez votre activité</strong>
          <p>
            Si vous repérez une connexion ou une action que vous ne reconnaissez
            pas, modifiez immédiatement votre mot de passe.
          </p>
        </div>
      </section>

      <section className="panel activity-panel">
        <div className="activity-panel-heading">
          <div>
            <h2>Historique des activités</h2>
            <p>Les événements récents associés à votre compte.</p>
          </div>
          <span className="activity-count">
            {data ? `${data.count} événement(s)` : "Historique"}
          </span>
        </div>

        {error && <div className="form-alert error">{error}</div>}

        {loading && !data ? (
          <div className="activity-loading">Chargement de votre historique...</div>
        ) : data ? (
          <AuditTable rows={data.results || []} showUser={false} />
        ) : null}

        <Pager data={data} page={page} setPage={setPage} />
      </section>
    </div>
  );
}
