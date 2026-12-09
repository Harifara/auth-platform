import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { useNotification } from "../NotificationContext.jsx";

const STATUS_LABELS = { pending: "En attente", approved: "Approuvé", rejected: "Refusé", suspended: "Suspendu" };
const ROLE_LABELS = { user: "Utilisateur", manager: "Gestionnaire", admin: "Administrateur" };

export default function AdminUsers() {
  const { user: currentUser } = useAuth();
  const { notify } = useNotification();
  const isSuperAdmin = Boolean(currentUser?.is_superuser);
  const [users, setUsers] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(1);
  const [count, setCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");
  const [deletingId, setDeletingId] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await api("/admin/users/?page=" + page);
      const rows = Array.isArray(result) ? result : (result.results || []);
      setUsers(rows);
      setCount(Array.isArray(result) ? rows.length : (result.count || 0));
      setDrafts((current) => {
        const next = { ...current };
        rows.forEach((account) => {
          next[account.id] = {
            account_status: account.account_status,
            is_active: account.is_active,
            role: account.role,
            is_superuser: Boolean(account.is_superuser),
          };
        });
        return next;
      });
    } catch (error) {
      notify({ type: "error", title: "Chargement impossible", message: error.message || "Impossible de charger les comptes." });
    } finally { setLoading(false); }
  }, [page, notify]);

  useEffect(() => { load(); }, [load]);

  const visibleUsers = useMemo(() => users.filter((account) => {
    const term = search.trim().toLowerCase();
    const matchesText = !term || [account.email, account.full_name, account.phone].filter(Boolean).some((value) => value.toLowerCase().includes(term));
    return matchesText
      && (!statusFilter || account.account_status === statusFilter)
      && (!roleFilter || account.role === roleFilter);
  }), [users, search, statusFilter, roleFilter]);

  const updateDraft = (id, patch) => setDrafts((current) => ({ ...current, [id]: { ...current[id], ...patch } }));

  const save = async (account) => {
    const draft = drafts[account.id];
    if (!isSuperAdmin && account.role !== "user") {
      notify({ type: "warning", title: "Modification protégée", message: "Un administrateur classique ne peut modifier que les comptes utilisateurs." });
      return;
    }
    const body = {
      account_status: draft.account_status,
      is_active: draft.is_active,
    };
    if (isSuperAdmin) {
      body.role = draft.role;
      body.is_superuser = Boolean(draft.is_superuser);
      body.is_staff = Boolean(draft.is_superuser);
    }
    setSavingId(account.id);
    try {
      await api("/admin/users/" + account.id + "/", { method: "PATCH", body });
      notify({ type: "success", title: "Compte mis à jour", message: account.email + " a été modifié." });
      await load();
    } catch (error) {
      notify({ type: "error", title: "Mise à jour impossible", message: error.message || "Vérifiez vos droits et réessayez." });
    } finally { setSavingId(""); }
  };

  const remove = async (account) => {
    if (account.id === currentUser?.id) {
      notify({ type: "warning", title: "Action impossible", message: "Vous ne pouvez pas supprimer votre propre compte." });
      return;
    }
    if (!window.confirm("Supprimer définitivement le compte " + account.email + " ? Cette action est irréversible.")) return;
    setDeletingId(account.id);
    try {
      await api("/admin/users/" + account.id + "/", { method: "DELETE" });
      notify({ type: "success", title: "Compte supprimé", message: account.email + " a été supprimé." });
      if (users.length === 1 && page > 1) setPage((value) => value - 1);
      else await load();
    } catch (error) {
      notify({ type: "error", title: "Suppression impossible", message: error.message || "Vérifiez vos droits et réessayez." });
    } finally { setDeletingId(""); }
  };

  return (
    <div className="admin-users-page">
      <header className="page-header">
        <div>
          <span className="page-eyebrow">{isSuperAdmin ? "CONTRÔLE GLOBAL" : "ADMINISTRATION"}</span>
          <h1>{isSuperAdmin ? "Administration globale des comptes" : "Gestion des utilisateurs"}</h1>
          <p>{isSuperAdmin
            ? "Gérez les comptes, les rôles, les accès et les statuts de toute la plateforme ECART."
            : "Consultez les comptes et gérez l'approbation et l'activation des utilisateurs."}</p>
        </div>
        {isSuperAdmin && <span className="profile-tag approved">Superadministrateur</span>}
      </header>

      <section className="panel admin-users-toolbar">
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Rechercher par nom, e-mail ou téléphone" />
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">Tous les statuts</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}>
          <option value="">Tous les rôles</option>
          {Object.entries(ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <strong>{count} compte(s)</strong>
      </section>

      <section className="panel admin-users-panel">
        {loading ? <p className="center">Chargement des comptes…</p> : (
          <div className="admin-users-table-wrap">
            <table className="admin-users-table">
              <thead><tr>
                <th>Compte</th><th>Rôle</th>{isSuperAdmin && <th>Super admin</th>}
                <th>Statut</th><th>Actif</th><th>E-mail vérifié</th><th>Inscription</th><th>Actions</th>
              </tr></thead>
              <tbody>
                {visibleUsers.map((account) => {
                  const draft = drafts[account.id] || account;
                  const self = account.id === currentUser?.id;
                  const protectedAccount = !isSuperAdmin && account.role !== "user";
                  return (
                    <tr key={account.id}>
                      <td><strong>{account.full_name || "—"}</strong><small>{account.email}</small></td>
                      <td>{isSuperAdmin ? (
                        <select value={draft.role} onChange={(event) => updateDraft(account.id, { role: event.target.value })}>
                          {Object.entries(ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      ) : (ROLE_LABELS[account.role] || account.role)}</td>
                      {isSuperAdmin && <td><input type="checkbox" checked={Boolean(draft.is_superuser)} disabled={self} onChange={(event) => updateDraft(account.id, { is_superuser: event.target.checked, ...(event.target.checked ? { role: "admin" } : {}) })} /></td>}
                      <td><select disabled={protectedAccount} value={draft.account_status} onChange={(event) => updateDraft(account.id, { account_status: event.target.value })}>
                        {Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select></td>
                      <td><input type="checkbox" disabled={protectedAccount} checked={Boolean(draft.is_active)} onChange={(event) => updateDraft(account.id, { is_active: event.target.checked })} /></td>
                      <td>{account.is_email_verified ? "Oui" : "Non"}</td>
                      <td>{account.date_joined ? new Date(account.date_joined).toLocaleDateString("fr-FR") : "—"}</td>
                      <td className="admin-actions">
                        {protectedAccount ? <span className="admin-protected">Protégé</span> : <>
                          <button className="small-button" disabled={savingId === account.id || self && !isSuperAdmin} onClick={() => save(account)}>{savingId === account.id ? "Enregistrement…" : "Enregistrer"}</button>
                          {isSuperAdmin && !self && <button className="small-button danger" disabled={deletingId === account.id} onClick={() => remove(account)}>{deletingId === account.id ? "Suppression…" : "Supprimer"}</button>}
                        </>}
                      </td>
                    </tr>
                  );
                })}
                {!visibleUsers.length && <tr><td colSpan={isSuperAdmin ? 8 : 7} className="admin-users-empty">Aucun compte correspondant.</td></tr>}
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
