import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { useNotification } from "../NotificationContext.jsx";

const STATUS_LABELS = { pending: "En attente", approved: "Approuvé", rejected: "Refusé", suspended: "Suspendu" };
const ROLE_LABELS = { user: "Utilisateur", manager: "Gestionnaire", admin: "Administrateur" };

export default function AdminUsers() {
  const { notify } = useNotification();
  const [users, setUsers] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api("/admin/users/?page=" + page);
      setUsers(result.results || []);
      setCount(result.count || 0);
      setDrafts((current) => {
        const next = { ...current };
        (result.results || []).forEach((user) => {
          next[user.id] = { account_status: user.account_status, is_active: user.is_active };
        });
        return next;
      });
    } catch (error) {
      notify({ type: "error", title: "Chargement impossible", message: error.message || "Impossible de charger les comptes." });
    } finally { setLoading(false); }
  }, [page, notify]);

  useEffect(() => { load(); }, [load]);

  const visibleUsers = useMemo(() => users.filter((user) => {
    const term = search.trim().toLowerCase();
    const matchesText = !term || [user.email, user.full_name, user.phone].filter(Boolean).some((value) => value.toLowerCase().includes(term));
    return matchesText && (!statusFilter || user.account_status === statusFilter);
  }), [users, search, statusFilter]);

  const updateDraft = (id, patch) => setDrafts((current) => ({ ...current, [id]: { ...current[id], ...patch } }));

  const save = async (user) => {
    if (user.role !== "user") {
      notify({ type: "warning", title: "Modification protégée", message: "Seul le superadministrateur peut modifier les comptes administrateurs." });
      return;
    }
    setSavingId(user.id);
    try {
      await api("/admin/users/" + user.id + "/", { method: "PATCH", body: drafts[user.id] });
      notify({ type: "success", title: "Compte mis à jour", message: user.email + " a été modifié." });
      await load();
    } catch (error) {
      notify({ type: "error", title: "Mise à jour impossible", message: error.message || "Vérifiez vos droits et réessayez." });
    } finally { setSavingId(""); }
  };

  return (
    <div className="admin-users-page">
      <header className="page-header">
        <div><span className="page-eyebrow">ADMINISTRATION</span><h1>Gestion des utilisateurs</h1><p>Consultez les comptes et gérez leur approbation et leur activation.</p></div>
      </header>
      <section className="panel admin-users-toolbar">
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Rechercher par nom, e-mail ou téléphone" />
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">Tous les statuts</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <strong>{count} compte(s)</strong>
      </section>
      <section className="panel admin-users-panel">
        {loading ? <p className="center">Chargement des comptes…</p> : (
          <div className="admin-users-table-wrap">
            <table className="admin-users-table">
              <thead><tr><th>Utilisateur</th><th>Rôle</th><th>Statut</th><th>Compte actif</th><th>E-mail vérifié</th><th>Inscription</th><th>Action</th></tr></thead>
              <tbody>
                {visibleUsers.map((user) => {
                  const draft = drafts[user.id] || { account_status: user.account_status, is_active: user.is_active };
                  const protectedAccount = user.role !== "user";
                  return (
                    <tr key={user.id}>
                      <td><strong>{user.full_name || "—"}</strong><small>{user.email}</small></td>
                      <td>{ROLE_LABELS[user.role] || user.role}</td>
                      <td><select disabled={protectedAccount} value={draft.account_status} onChange={(e) => updateDraft(user.id, { account_status: e.target.value })}>
                        {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select></td>
                      <td><input type="checkbox" disabled={protectedAccount} checked={Boolean(draft.is_active)} onChange={(e) => updateDraft(user.id, { is_active: e.target.checked })} /></td>
                      <td>{user.is_email_verified ? "Oui" : "Non"}</td>
                      <td>{user.date_joined ? new Date(user.date_joined).toLocaleDateString("fr-FR") : "—"}</td>
                      <td>{protectedAccount ? <span className="admin-protected">Protégé</span> : <button className="small-button" disabled={savingId === user.id} onClick={() => save(user)}>{savingId === user.id ? "Enregistrement…" : "Enregistrer"}</button>}</td>
                    </tr>
                  );
                })}
                {!visibleUsers.length && <tr><td colSpan="7" className="admin-users-empty">Aucun compte correspondant.</td></tr>}
              </tbody>
            </table>
          </div>
        )}
        <div className="admin-users-pagination">
          <button className="secondary" disabled={page <= 1 || loading} onClick={() => setPage((value) => value - 1)}>Précédent</button>
          <span>Page {page} · {count} compte(s)</span>
          <button className="secondary" disabled={loading || page * 25 >= count} onClick={() => setPage((value) => value + 1)}>Suivant</button>
        </div>
      </section>
    </div>
  );
}
