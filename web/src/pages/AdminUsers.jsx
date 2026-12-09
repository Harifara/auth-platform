import { useCallback, useEffect, useMemo, useState } from "react";
import { api, stockRootApi } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { useNotification } from "../NotificationContext.jsx";

const STATUS_LABELS = { pending: "En attente", approved: "Approuvé", rejected: "Refusé", suspended: "Suspendu" };
const ROLE_LABELS = { user: "Utilisateur", manager: "Gestionnaire", admin: "Administrateur" };

export default function AdminUsers() {
  const { user: currentUser } = useAuth();
  const { notify } = useNotification();
  const isSuperAdmin = Boolean(currentUser?.is_superuser);
  const [users, setUsers] = useState([]);
  const [organizations, setOrganizations] = useState([]);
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
      const [result, orgResult] = await Promise.all([
        api("/admin/users/?page=" + page),
        isSuperAdmin ? stockRootApi("/api/organizations/admin/all/").catch(() => ({ results: [] })) : Promise.resolve({ results: [] }),
      ]);
      const rows = Array.isArray(result) ? result : (result.results || []);
      setOrganizations(Array.isArray(orgResult) ? orgResult : (orgResult.results || []));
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
            organization_id: account.organization_id || "",
            service_code: account.service_code || "",
          };
        });
        return next;
      });
    } catch (error) {
      notify({ type: "error", title: "Chargement impossible", message: error.message || "Impossible de charger les comptes." });
    } finally { setLoading(false); }
  }, [page, notify, isSuperAdmin]);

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
      body.organization_id = draft.organization_id || null;
      body.service_code = draft.service_code || "";
    }
    setSavingId(account.id);
    try {
      await api("/admin/users/" + account.id + "/", { method: "PATCH", body });
      if (isSuperAdmin && draft.organization_id && draft.service_code === "stock") {
        await stockRootApi("/api/organizations/admin/assign/", {
          method: "POST", body: { user_id: account.id, organization_id: draft.organization_id, role_name: draft.role === "admin" ? "Administrateur" : draft.role === "manager" ? "Gestionnaire" : "Opérateur" },
        });
      }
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
                <th>Compte</th><th>Rôle</th>{isSuperAdmin && <><th>Super admin</th><th>Organisation</th><th>Service</th></>}
                <th>Statut</th><th>Actif</th><th>E-mail vérifié</th><th>Inscription</th><th>Actions</th>
              </tr></thead>
              <tbody>
                {visibleUsers.map((account) => {
                  const draft = drafts[account.id] || account;
                  const self = account.id === currentUser?.id;
                  const protectedAccount = !isSuperAdmin && account.role !== "user";
                  return (
                    <tr key={account.id}>
                      <td><div className="admin-user-identity">{account.avatar_url ? <img src={account.avatar_url} alt="" /> : <span className="admin-user-avatar">{(account.full_name || account.email || "U").charAt(0).toUpperCase()}</span>}<div><strong>{account.full_name || "—"}</strong><small>{account.email}</small></div></div></td>
                      <td>{isSuperAdmin ? (
                        <select value={draft.role} onChange={(event) => updateDraft(account.id, { role: event.target.value })}>
                          {Object.entries(ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                        </select>
                      ) : (ROLE_LABELS[account.role] || account.role)}</td>
                      {isSuperAdmin && <td><input type="checkbox" checked={Boolean(draft.is_superuser)} disabled={self} onChange={(event) => updateDraft(account.id, { is_superuser: event.target.checked, ...(event.target.checked ? { role: "admin", organization_id: "", service_code: "" } : {}) })} /></td>}
                      {isSuperAdmin && <td><select disabled={self || draft.is_superuser} value={draft.organization_id || ""} onChange={(event) => updateDraft(account.id, { organization_id: event.target.value, ...(event.target.value ? {} : { service_code: "" }) })}>
                        <option value="">Aucune organisation</option>
                        {organizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}
                      </select></td>}
                      {isSuperAdmin && <td><select disabled={self || draft.is_superuser || !draft.organization_id} value={draft.service_code || ""} onChange={(event) => updateDraft(account.id, { service_code: event.target.value })}>
                        <option value="">Aucun service</option>
                        <option value="stock">Gestion de stock</option>
                        <option value="finance">Finance (à développer)</option>
                        <option value="hr">Ressources humaines (à développer)</option>
                        <option value="administration">Administration (à développer)</option>
                        <option value="publication">Publication</option>
                      </select></td>}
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
                {!visibleUsers.length && <tr><td colSpan={isSuperAdmin ? 10 : 7} className="admin-users-empty">Aucun compte correspondant.</td></tr>}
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
