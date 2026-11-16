const fmt = (iso) =>
  new Date(iso).toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "medium",
  });

const shortAgent = (ua = "") =>
  ua.length > 45 ? ua.slice(0, 45) + "..." : ua;

export default function AuditTable({ rows = [], showUser = true }) {
  if (!rows.length) {
    return (
      <div className="table-empty">
        <div className="empty-icon">—</div>
        <strong>Aucune activité enregistrée</strong>
        <p>Les événements apparaîtront ici lorsqu'ils seront disponibles.</p>
      </div>
    );
  }

  return (
    <div className="table-wrap professional-table-wrap">
      <table className="professional-table">
        <thead>
          <tr>
            <th>Date et heure</th>
            {showUser && <th>Utilisateur</th>}
            <th>Action</th>
            <th>Résultat</th>
            <th>Adresse IP</th>
            <th>Appareil</th>
            <th>Détails</th>
          </tr>
        </thead>

        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>
                <span className="audit-date">{fmt(r.created_at)}</span>
              </td>

              {showUser && (
                <td>
                  <strong>{r.email || "—"}</strong>
                  {r.user_name && (
                    <small className="table-subtext">{r.user_name}</small>
                  )}
                </td>
              )}

              <td>
                <span className="audit-action">
                  {r.action_label || r.action || "—"}
                </span>
              </td>

              <td>
                <span
                  className={`audit-result ${
                    r.success ? "result-success" : "result-failure"
                  }`}
                >
                  <span>{r.success ? "✓" : "!"}</span>
                  {r.success ? "Réussi" : "Échec"}
                </span>
              </td>

              <td>
                <span className="audit-ip">{r.ip_address || "—"}</span>
              </td>

              <td>
                <strong className="audit-client">{r.client || "Inconnu"}</strong>
                {r.user_agent && (
                  <small className="table-subtext" title={r.user_agent}>
                    {shortAgent(r.user_agent)}
                  </small>
                )}
              </td>

              <td>
                <details className="audit-details">
                  <summary>Consulter</summary>
                  <pre>{JSON.stringify(r.metadata || {}, null, 2)}</pre>
                </details>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ data, page, setPage, pageSize = 15 }) {
  if (!data) return null;

  const totalPages = Math.max(1, Math.ceil(data.count / pageSize));

  return (
    <div className="pager professional-pager">
      <button
        type="button"
        className="secondary"
        disabled={!data.previous}
        onClick={() => setPage(page - 1)}
      >
        ← Précédent
      </button>

      <span>
        Page <strong>{page}</strong>
        <span className="pager-separator">/</span>
        {totalPages}
        <small>{data.count} événement(s)</small>
      </span>

      <button
        type="button"
        className="secondary"
        disabled={!data.next}
        onClick={() => setPage(page + 1)}
      >
        Suivant →
      </button>
    </div>
  );
}
