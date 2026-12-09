import { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { useNotification } from "../NotificationContext.jsx";

const EMPTY = { organization_name: "", title: "", excerpt: "", content: "", image_url: "", category: "", status: "draft" };

export default function PublicationManagement() {
  const { user } = useAuth();
  const { notify } = useNotification();
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api("/publications/manage/");
      setItems(Array.isArray(data) ? data : data.results || []);
    } catch (error) {
      notify({ type: "error", title: "Chargement impossible", message: error.message });
    } finally { setLoading(false); }
  }, [notify]);

  useEffect(() => { load(); }, [load]);

  const reset = () => { setForm({ ...EMPTY, organization_name: user?.organization_name || "" }); setEditing(""); };

  const edit = (item) => {
    setEditing(item.id);
    setForm({ organization_name: item.organization_name, title: item.title, excerpt: item.excerpt || "", content: item.content, image_url: item.image_url || "", category: item.category || "", status: item.status });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form };
      if (user?.is_superuser && !editing) {
        const org = window.prompt("Identifiant UUID de l'organisation à associer à cette publication :");
        if (!org) { setSaving(false); return; }
        payload.organization_id = org.trim();
      }
      await api(editing ? "/publications/manage/" + editing + "/" : "/publications/manage/", { method: editing ? "PATCH" : "POST", body: payload });
      notify({ type: "success", title: editing ? "Publication mise à jour" : "Publication enregistrée", message: form.status === "published" ? "La publication est visible sur la page d'accueil publique." : "Le contenu est enregistré en brouillon." });
      reset();
      await load();
    } catch (error) {
      notify({ type: "error", title: "Enregistrement impossible", message: error.message || "Vérifiez les informations saisies." });
    } finally { setSaving(false); }
  };

  const remove = async (item) => {
    if (!window.confirm("Supprimer définitivement cette publication ?")) return;
    try {
      await api("/publications/manage/" + item.id + "/", { method: "DELETE" });
      notify({ type: "success", title: "Publication supprimée", message: item.title });
      if (editing === item.id) reset();
      await load();
    } catch (error) { notify({ type: "error", title: "Suppression impossible", message: error.message }); }
  };

  const statusLabel = { draft: "Brouillon", published: "Publié", archived: "Archivé" };

  return (
    <div className="publication-admin-page">
      <header className="page-header"><div><span className="page-eyebrow">SERVICE PUBLICATION</span><h1>Gestion des publications</h1><p>Créez et gérez les contenus publics de votre organisation.</p></div><span className="profile-tag approved">{items.length} contenu(s)</span></header>
      <form className="panel publication-form" onSubmit={save}>
        <div className="publication-form-heading"><div><h2>{editing ? "Modifier la publication" : "Nouvelle publication"}</h2><p>Les brouillons restent privés. Seuls les contenus publiés apparaissent sur la page d'accueil.</p></div>{editing && <button type="button" className="secondary" onClick={reset}>Annuler</button>}</div>
        <label>Nom de l'organisation<input required maxLength="180" value={form.organization_name} onChange={(e) => setForm({ ...form, organization_name: e.target.value })} placeholder="Nom affiché publiquement" /></label>
        <label>Titre<input required maxLength="180" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Titre de la publication" /></label>
        <label>Résumé<textarea rows="2" maxLength="320" value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} placeholder="Résumé court visible dans la liste" /></label>
        <label>Contenu<textarea required rows="7" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="Rédigez votre publication…" /></label>
        <div className="publication-form-row"><label>Catégorie<input maxLength="80" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Actualité, annonce…" /></label><label>URL de l'image<input type="url" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://…" /></label><label>Statut<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="draft">Brouillon</option><option value="published">Publier maintenant</option><option value="archived">Archiver</option></select></label></div>
        <div className="publication-form-actions"><span>Organisation : {user?.organization_id || "Sélection superadmin"}</span><button className="primary" disabled={saving}>{saving ? "Enregistrement…" : editing ? "Enregistrer les modifications" : "Enregistrer la publication"}</button></div>
      </form>
      <section className="panel publication-list-panel"><div className="publication-list-heading"><div><h2>Contenus de l'organisation</h2><p>La liste est limitée à votre organisation.</p></div><button type="button" className="secondary" onClick={load}>Actualiser</button></div>
        {loading ? <p className="center">Chargement…</p> : !items.length ? <div className="public-empty"><h3>Aucun contenu enregistré</h3><p>Créez votre première publication avec le formulaire ci-dessus.</p></div> : <div className="publication-admin-list">{items.map((item) => <article className="publication-admin-item" key={item.id}><div><span className={"publication-status status-" + item.status}>{statusLabel[item.status]}</span><h3>{item.title}</h3><p>{item.organization_name} · {item.category || "Sans catégorie"}</p><small>Mis à jour le {new Date(item.updated_at).toLocaleDateString("fr-FR")}</small></div><div className="publication-item-actions"><button type="button" className="secondary" onClick={() => edit(item)}>Modifier</button><button type="button" className="danger" onClick={() => remove(item)}>Supprimer</button></div></article>)}</div>}
      </section>
    </div>
  );
}
