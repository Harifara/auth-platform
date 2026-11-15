import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import AuditTable, { Pager } from "../components/AuditTable.jsx";
import { buildQuery, useAudit } from "../useAudit.js";

const ACTIONS = {
  register: "Inscription",
  login_success: "Connexion réussie",
  login_failed: "Connexion échouée",
  logout: "Déconnexion",
  password_change: "Changement de mot de passe",
  password_reset_request: "Demande de réinitialisation",
  password_reset_confirm: "Réinitialisation du mot de passe",
  email_verified: "Email confirmé",
  profile_update: "Modification du profil",
  audit_export: "Export du journal d'audit",
};

const EMPTY = { email: "", action: "", success: "", client: "", ip: "", date_from: "", date_to: "" };

export default function AuditLog() {
  const [draft, setDraft] = useState(EMPTY);
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [stats, setStats] = useState(null);
  const { data, error, loading } = useAudit("/audit/", filters, page, 25);
  const set = (k) => (e) => setDraft({ ...draft, [k]: e.target.value });

  useEffect(() => { api("/audit/stats/").then(setStats).catch(() => {}); }, []);

  const apply = (e) => { e.preventDefault(); setFilters(draft); setPage(1); };
  const reset = () => { setDraft(EMPTY); setFilters(EMPTY); setPage(1); };

  const exportCsv = async () => {
    const blob = await api(`/audit/export/?${buildQuery(filters)}`, { raw: true });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "audit.csv"; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="card xwide">
      <header>
        <h1>Journal d'audit</h1>
        <Link to="/">← Profil</Link>
      </header>

      {stats && (
        <div className="stats">
          <div><strong>{stats.total}</strong><small>événements (24 h)</small></div>
          <div><strong>{stats.by_action.login_success || 0}</strong><small>connexions réussies</small></div>
          <div className={stats.failed_logins ? "warn" : ""}><strong>{stats.failed_logins}</strong><small>échecs de connexion</small></div>
          <div><strong>{stats.top_failed_ips[0]?.ip || "—"}</strong><small>IP la + active en échec</small></div>
        </div>
      )}

      <form className="filters" onSubmit={apply}>
        <input placeholder="Email contient…" value={draft.email} onChange={set("email")} />
        <select value={draft.action} onChange={set("action")}>
          <option value="">Toutes les actions</option>
          {Object.entries(ACTIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={draft.success} onChange={set("success")}>
          <option value="">Succès + échecs</option>
          <option value="true">Succès</option>
          <option value="false">Échecs</option>
        </select>
        <select value={draft.client} onChange={set("client")}>
          <option value="">Web + mobile + API</option>
          <option value="web">Web</option>
          <option value="mobile">Mobile</option>
          <option value="api">API</option>
        </select>
        <input placeholder="Adresse IP" value={draft.ip} onChange={set("ip")} />
        <input type="date" value={draft.date_from} onChange={set("date_from")} title="Du" />
        <input type="date" value={draft.date_to} onChange={set("date_to")} title="Au" />
        <button>Filtrer</button>
        <button type="button" className="secondary" onClick={reset}>Réinitialiser</button>
        <button type="button" className="secondary" onClick={exportCsv}>Exporter CSV</button>
      </form>

      {error && <p className="error">{error}</p>}
      {loading && !data ? <p>Chargement…</p> : data && <AuditTable rows={data.results} />}
      <Pager data={data} page={page} setPage={setPage} />
    </div>
  );
}
