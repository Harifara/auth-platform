import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useNotification } from "../NotificationContext.jsx";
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
  email_verified: "E-mail confirmé",
  profile_update: "Modification du profil",
  audit_export: "Export du journal d'audit",
};

const EMPTY = {
  email: "",
  action: "",
  success: "",
  client: "",
  ip: "",
  date_from: "",
  date_to: "",
};

export default function AuditLog() {
  const { notify } = useNotification();

  const [draft, setDraft] = useState(EMPTY);
  const [filters, setFilters] = useState(EMPTY);
  const [page, setPage] = useState(1);
  const [stats, setStats] = useState(null);
  const [statsError, setStatsError] = useState("");
  const [exporting, setExporting] = useState(false);

  const { data, error, loading } = useAudit("/audit/", filters, page, 25);

  const set = (key) => (e) =>
    setDraft((previous) => ({
      ...previous,
      [key]: e.target.value,
    }));

  useEffect(() => {
    let alive = true;

    api("/audit/stats/")
      .then((result) => {
        if (alive) {
          setStats(result);
          setStatsError("");
        }
      })
      .catch((err) => {
        if (alive) {
          setStatsError(err.message || "Impossible de charger les statistiques.");
          notify({
            type: "error",
            title: "Chargement impossible !",
            message:
              err.message || "Impossible de charger les statistiques du journal d'audit.",
          });
        }
      });

    return () => {
      alive = false;
    };
  }, [notify]);

  const apply = (e) => {
    e.preventDefault();
    setFilters({ ...draft });
    setPage(1);
  };

  const reset = () => {
    setDraft({ ...EMPTY });
    setFilters({ ...EMPTY });
    setPage(1);
  };

  const exportCsv = async () => {
    setExporting(true);

    try {
      const blob = await api(
        `/audit/export/?${buildQuery(filters)}`,
        { raw: true }
      );

      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");

      link.href = url;
      link.download = "audit.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();

      URL.revokeObjectURL(url);

      notify({
        type: "success",
        title: "Export réussi !",
        message: "Le fichier CSV du journal d'audit a été généré.",
      });
    } catch (err) {
      notify({
        type: "error",
        title: "Échec de l'export !",
        message: err.message || "Impossible d'exporter le journal d'audit.",
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="audit-page">
      <header className="page-header">
        <div>
          <span className="page-eyebrow">ADMINISTRATION ET SÉCURITÉ</span>
          <h1>Journal d'audit</h1>
          <p>
            Surveillez les connexions, les opérations et les événements
            enregistrés sur la plateforme.
          </p>
        </div>

        <Link to="/profile" className="secondary activity-profile-link">
          Mon profil
        </Link>
      </header>

      {statsError && (
        <div className="form-alert error">
          Impossible de charger les statistiques : {statsError}
        </div>
      )}

      <section className="audit-stats-grid">
        <article className="audit-stat-card">
          <span className="audit-stat-label">Événements · 24 heures</span>
          <strong>{stats ? stats.total ?? 0 : "—"}</strong>
          <small>Activités enregistrées</small>
        </article>

        <article className="audit-stat-card">
          <span className="audit-stat-label">Connexions réussies</span>
          <strong>{stats ? stats.by_action?.login_success ?? 0 : "—"}</strong>
          <small>Authentifications acceptées</small>
        </article>

        <article className="audit-stat-card">
          <span className="audit-stat-label">Échecs de connexion</span>
          <strong className={stats?.failed_logins ? "audit-stat-warning" : ""}>
            {stats ? stats.failed_logins ?? 0 : "—"}
          </strong>
          <small>Tentatives refusées</small>
        </article>

        <article className="audit-stat-card">
          <span className="audit-stat-label">IP la plus concernée</span>
          <strong className="audit-stat-ip">
            {stats?.top_failed_ips?.[0]?.ip || "—"}
          </strong>
          <small>Échecs de connexion</small>
        </article>
      </section>

      <section className="panel audit-filter-panel">
        <div className="activity-panel-heading">
          <div>
            <h2>Recherche et filtres</h2>
            <p>Affinez les événements à consulter.</p>
          </div>
        </div>

        <form className="audit-filters-form" onSubmit={apply}>
          <div className="field">
            <label htmlFor="audit-email">Adresse e-mail</label>
            <input
              id="audit-email"
              type="text"
              placeholder="Rechercher un e-mail"
              value={draft.email}
              onChange={set("email")}
            />
          </div>

          <div className="field">
            <label htmlFor="audit-action">Type d'action</label>
            <select
              id="audit-action"
              value={draft.action}
              onChange={set("action")}
            >
              <option value="">Toutes les actions</option>
              {Object.entries(ACTIONS).map(([key, value]) => (
                <option key={key} value={key}>{value}</option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="audit-result">Résultat</label>
            <select
              id="audit-result"
              value={draft.success}
              onChange={set("success")}
            >
              <option value="">Succès et échecs</option>
              <option value="true">Succès</option>
              <option value="false">Échecs</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="audit-client">Origine</label>
            <select
              id="audit-client"
              value={draft.client}
              onChange={set("client")}
            >
              <option value="">Toutes les origines</option>
              <option value="web">Web</option>
              <option value="mobile">Mobile</option>
              <option value="api">API</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="audit-ip">Adresse IP</label>
            <input
              id="audit-ip"
              type="text"
              placeholder="Ex. 192.168.1.1"
              value={draft.ip}
              onChange={set("ip")}
            />
          </div>

          <div className="field">
            <label htmlFor="audit-date-from">Date de début</label>
            <input
              id="audit-date-from"
              type="date"
              value={draft.date_from}
              onChange={set("date_from")}
            />
          </div>

          <div className="field">
            <label htmlFor="audit-date-to">Date de fin</label>
            <input
              id="audit-date-to"
              type="date"
              value={draft.date_to}
              onChange={set("date_to")}
            />
          </div>

          <div className="audit-filter-actions">
            <button type="submit">Appliquer les filtres</button>
            <button type="button" className="secondary" onClick={reset}>
              Réinitialiser
            </button>
            <button
              type="button"
              className="secondary"
              onClick={exportCsv}
              disabled={exporting}
            >
              {exporting ? "Exportation..." : "↓ Exporter CSV"}
            </button>
          </div>
        </form>
      </section>

      <section className="panel audit-results-panel">
        <div className="activity-panel-heading">
          <div>
            <h2>Événements enregistrés</h2>
            <p>Historique des opérations de la plateforme.</p>
          </div>

          <span className="activity-count">
            {data ? `${data.count} événement(s)` : "Journal"}
          </span>
        </div>

        {error && <div className="form-alert error">{error}</div>}

        {loading && !data ? (
          <div className="activity-loading">
            Chargement du journal d'audit...
          </div>
        ) : data ? (
          <AuditTable rows={data.results || []} />
        ) : null}

        <Pager data={data} page={page} setPage={setPage} pageSize={25} />
      </section>
    </div>
  );
}
