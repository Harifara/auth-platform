const fmt = (iso) =>
  new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "medium" });

const shortAgent = (ua = "") => (ua.length > 40 ? ua.slice(0, 40) + "…" : ua);

export default function AuditTable({ rows, showUser = true }) {
  if (!rows.length) return <p>Aucune entrée.</p>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date / heure</th>
            {showUser && <th>Qui</th>}
            <th>Action</th>
            <th>Résultat</th>
            <th>IP</th>
            <th>Appareil</th>
            <th>Détails</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td>{fmt(r.created_at)}</td>
              {showUser && <td>{r.email || "—"}{r.user_name ? <small> ({r.user_name})</small> : null}</td>}
              <td>{r.action_label}</td>
              <td className={r.success ? "ok" : "error"}>{r.success ? "✓" : "✗ échec"}</td>
              <td>{r.ip_address || "—"}</td>
              <td><strong>{r.client}</strong> <small title={r.user_agent}>{shortAgent(r.user_agent)}</small></td>
              <td><small>{Object.keys(r.metadata || {}).length ? JSON.stringify(r.metadata) : ""}</small></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pager({ data, page, setPage }) {
  if (!data) return null;
  return (
    <div className="pager">
      <button className="secondary" disabled={!data.previous} onClick={() => setPage(page - 1)}>← Précédent</button>
      <span>Page {page} — {data.count} entrée(s)</span>
      <button className="secondary" disabled={!data.next} onClick={() => setPage(page + 1)}>Suivant →</button>
    </div>
  );
}
