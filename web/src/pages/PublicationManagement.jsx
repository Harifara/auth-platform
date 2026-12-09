import { useCallback, useEffect, useState } from "react";
import { api, stockRootApi } from "../api.js";
import { useAuth } from "../AuthContext.jsx";
import { useNotification } from "../NotificationContext.jsx";

const makeId = () => globalThis.crypto?.randomUUID?.() || String(Date.now()) + Math.random();
const EMPTY = { organization_id: "", organization_name: "", title: "", excerpt: "", content: "", image_url: "", media_blocks: [], category: "", status: "draft" };
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function PublicationManagement() {
  const { user } = useAuth();
  const { notify } = useNotification();
  const [items, setItems] = useState([]);
  const [organizations, setOrganizations] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState([]);
  const isSuperAdmin = Boolean(user?.is_superuser);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [data, orgData] = await Promise.all([
        api("/publications/manage/"),
        stockRootApi(isSuperAdmin ? "/api/organizations/admin/all/" : "/api/organizations/").catch(() => ({ results: [] })),
      ]);
      setItems(Array.isArray(data) ? data : data.results || []);
      const orgs = Array.isArray(orgData) ? orgData : orgData.results || [];
      setOrganizations(orgs);
      if (!isSuperAdmin && orgs[0]) {
        setForm((current) => current.organization_name ? current : { ...current, organization_id: orgs[0].id, organization_name: orgs[0].name });
      }
    } catch (error) {
      notify({ type: "error", title: "Chargement impossible", message: error.message });
    } finally { setLoading(false); }
  }, [notify, isSuperAdmin]);

  useEffect(() => { load(); }, [load]);

  const reset = () => {
    const own = organizations[0];
    setForm({ ...EMPTY, organization_id: own?.id || "", organization_name: own?.name || "" });
    setEditing("");
    setUploading([]);
  };

  const edit = (item) => {
    setEditing(item.id);
    setForm({
      organization_id: item.organization_id,
      organization_name: item.organization_name,
      title: item.title,
      excerpt: item.excerpt || "",
      content: item.content,
      image_url: item.image_url || "",
      media_blocks: (item.media_blocks || []).map((block) => ({ image_size: "large", image_position: "center", caption_position: "bottom", ...block, local_id: makeId(), preview_url: block.image_url, images: (block.images || []).map((image) => ({ ...image, preview_url: image.image_url })) })),
      category: item.category || "",
      status: item.status,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const addEditorialBlock = (type) => {
    const block = type === "quote"
      ? { local_id: makeId(), type: "quote", text: "", attribution: "", align: "center" }
      : { local_id: makeId(), type: "text", heading: "", text: "", align: "left" };
    setForm((current) => ({ ...current, media_blocks: [...current.media_blocks, block] }));
  };

  const updateBlock = (localId, key, value) => setForm((current) => ({
    ...current,
    media_blocks: current.media_blocks.map((block) => block.local_id === localId ? { ...block, [key]: value } : block),
  }));

  const updateGalleryImage = (localId, imageIndex, caption) => setForm((current) => ({
    ...current,
    media_blocks: current.media_blocks.map((block) => block.local_id === localId
      ? { ...block, images: (block.images || []).map((image, index) => index === imageIndex ? { ...image, caption } : image) }
      : block),
  }));

  const removeBlock = (localId) => {
    setForm((current) => ({ ...current, media_blocks: current.media_blocks.filter((block) => block.local_id !== localId) }));
    setUploading((current) => current.filter((id) => id !== localId));
  };

  const uploadImage = async (file, localId, target) => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      notify({ type: "error", title: "Format non accepté", message: "Choisissez une image JPG, PNG ou WEBP." });
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      notify({ type: "error", title: "Image trop volumineuse", message: "Chaque image doit peser 10 Mo maximum." });
      return;
    }
    const organizationId = form.organization_id || user?.organization_id;
    if (!organizationId && isSuperAdmin) {
      notify({ type: "error", title: "Organisation manquante", message: "Sélectionnez une organisation avant d'importer les photos." });
      return;
    }

    const preview = URL.createObjectURL(file);
    setUploading((current) => [...current, localId]);
    if (target === "cover") setForm((current) => ({ ...current, image_url: "", cover_preview: preview }));
    else setForm((current) => ({
      ...current,
      media_blocks: [...current.media_blocks, { local_id: localId, image_url: "", caption: "", image_size: "large", image_position: "center", caption_position: "bottom", preview_url: preview }],
    }));

    try {
      const body = new FormData();
      body.append("image", file);
      if (isSuperAdmin && organizationId) body.append("organization_id", organizationId);
      const result = await api("/publications/media/upload/", { method: "POST", body });
      if (target === "cover") {
        setForm((current) => ({ ...current, image_url: result.url, cover_preview: result.url }));
      } else {
        setForm((current) => ({
          ...current,
          media_blocks: current.media_blocks.map((block) => block.local_id === localId ? { ...block, image_url: result.url, preview_url: result.url } : block),
        }));
      }
    } catch (error) {
      if (target === "cover") setForm((current) => ({ ...current, image_url: "", cover_preview: "" }));
      else setForm((current) => ({ ...current, media_blocks: current.media_blocks.filter((block) => block.local_id !== localId) }));
      URL.revokeObjectURL(preview);
      notify({ type: "error", title: "Importation impossible", message: error.message || "La photo n'a pas pu être envoyée." });
    } finally {
      setUploading((current) => current.filter((id) => id !== localId));
    }
  };

  const addFiles = async (fileList) => {
    const selected = Array.from(fileList || []);
    const currentPhotos = form.media_blocks.reduce((total, block) => total + (block.type === "gallery" || block.type === "carousel" ? (block.images || []).length : (block.image_url ? 1 : 0)), 0);
    const remaining = 20 - currentPhotos;
    if (selected.length > remaining) notify({ type: "error", title: "Limite de photos", message: "Une publication peut contenir 20 photos maximum. Il vous reste " + Math.max(0, remaining) + " emplacement(s)." });
    const files = selected.slice(0, Math.max(0, remaining)).filter((file) => ACCEPTED_TYPES.includes(file.type) && file.size <= MAX_IMAGE_SIZE);
    if (!files.length) return;
    const localId = makeId();
    const initialImages = files.map((file) => ({ image_url: "", caption: "", preview_url: URL.createObjectURL(file) }));
    setForm((current) => ({ ...current, media_blocks: [...current.media_blocks, { local_id: localId, type: "gallery", layout: "grid", images: initialImages, caption: "", overlay_text: "", overlay_position: "bottom-left", overlay_color: "light", overlay_background: "dark", columns: 3, direction: "ltr", autoplay: false, image_size: "full", image_position: "center", caption_position: "bottom" }] }));
    setUploading((current) => [...current, localId]);
    const organizationId = form.organization_id || user?.organization_id;
    try {
      await Promise.all(files.map(async (file, index) => {
        const body = new FormData();
        body.append("image", file);
        if (isSuperAdmin && organizationId) body.append("organization_id", organizationId);
        const result = await api("/publications/media/upload/", { method: "POST", body });
        setForm((current) => ({ ...current, media_blocks: current.media_blocks.map((block) => block.local_id === localId ? { ...block, images: block.images.map((image, imageIndex) => imageIndex === index ? { ...image, image_url: result.url, preview_url: result.url } : image) } : block) }));
      }));
    } catch (error) {
      notify({ type: "error", title: "Importation partielle", message: error.message || "Certaines photos n'ont pas pu être envoyées. Vous pouvez retirer la galerie et recommencer." });
    } finally {
      setUploading((current) => current.filter((id) => id !== localId));
    }
  };

  const save = async (event) => {
    event.preventDefault();
    if (uploading.length) {
      notify({ type: "error", title: "Importation en cours", message: "Attendez la fin de l'envoi des photos avant d'enregistrer." });
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        media_blocks: form.media_blocks.map((block) => {
          if (block.type === "text" || block.type === "quote") return { type: block.type, heading: block.heading || "", text: block.text || "", attribution: block.attribution || "", align: block.align || "left" };
          if (block.type === "gallery" || block.type === "carousel" || block.type === "mosaic") return { type: block.layout === "carousel" ? "carousel" : block.layout === "mosaic" ? "mosaic" : "gallery", layout: block.layout || "grid", images: (block.images || []).filter((image) => image.image_url).map(({ image_url, caption }) => ({ image_url, caption })), caption: block.caption || "", overlay_text: block.overlay_text || "", overlay_position: block.overlay_position || "bottom-left", overlay_color: block.overlay_color || "light", overlay_background: block.overlay_background || "dark", overlay_x: block.overlay_x ?? 22, overlay_y: block.overlay_y ?? 82, columns: block.columns || 3, direction: block.direction || "ltr", autoplay: Boolean(block.autoplay), image_size: block.image_size || "full", image_position: block.image_position || "center", caption_position: block.caption_position || "bottom" };
          return block.image_url ? { type: "image", image_url: block.image_url, caption: block.caption || "", image_size: block.image_size || "large", image_position: block.image_position || "center", caption_position: block.caption_position || "bottom", overlay_text: block.overlay_text || "", overlay_position: block.overlay_position || "bottom-left", overlay_color: block.overlay_color || "light", overlay_background: block.overlay_background || "dark", overlay_x: block.overlay_x ?? 22, overlay_y: block.overlay_y ?? 82, overlay_align: block.overlay_align || "left" } : null;
        }).filter(Boolean),
      };
      delete payload.cover_preview;
      if (isSuperAdmin && !editing) {
        if (!payload.organization_id) throw new Error("Sélectionnez une organisation.");
        payload.organization_name = organizations.find((org) => String(org.id) === String(payload.organization_id))?.name || payload.organization_name;
      }
      await api(editing ? "/publications/manage/" + editing + "/" : "/publications/manage/", {
        method: editing ? "PATCH" : "POST",
        body: payload,
      });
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
      <header className="page-header"><div><span className="page-eyebrow">SERVICE PUBLICATION</span><h1>Gestion des publications</h1><p>Créez des articles, récits illustrés, citations, bannières, mosaïques, galeries et carrousels avec textes superposés.</p></div><span className="profile-tag approved">{items.length} contenu(s)</span></header>
      <form className="panel publication-form" onSubmit={save}>
        <div className="publication-form-heading"><div><h2>{editing ? "Modifier la publication" : "Nouvelle publication"}</h2><p>Les brouillons restent privés. Seuls les contenus publiés apparaissent sur la page d'accueil.</p></div>{editing && <button type="button" className="secondary" onClick={reset}>Annuler</button>}</div>
        {isSuperAdmin ? <label>Organisation<select required disabled={Boolean(editing) || uploading.length > 0} value={form.organization_id} onChange={(e) => { const org = organizations.find((item) => String(item.id) === e.target.value); setForm({ ...form, organization_id: e.target.value, organization_name: org?.name || "" }); }}><option value="">Sélectionner une organisation</option>{organizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}</select></label> : <label>Organisation<input readOnly value={form.organization_name || "Organisation attribuée à votre compte"} /></label>}
        <label>Titre<input required maxLength="180" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Titre de la publication" /></label>
        <label>Résumé<textarea rows="2" maxLength="320" value={form.excerpt} onChange={(e) => setForm({ ...form, excerpt: e.target.value })} placeholder="Résumé court de la publication" /></label>
        <label>Texte principal<textarea required rows="7" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} placeholder="Rédigez le texte principal de votre publication…" /></label>

        <label>Photo de couverture (facultative, URL)<input type="url" value={form.image_url} onChange={(e) => setForm({ ...form, image_url: e.target.value })} placeholder="https://…" /></label>
        {form.cover_preview && <img className="publication-media-preview" src={form.cover_preview} alt="Aperçu de la couverture" />}

        <div className="publication-blocks-heading">
          <div><h3>Blocs et modèles de publication</h3><p>Composez votre article avec des blocs de texte, citations, photos, bannières, galeries en grille, mosaïques ou carrousels. Superposez vos textes sur une photo ou sur toute une galerie. Jusqu’à 20 images, 10 Mo chacune.</p></div>
          <div className="publication-upload-actions">
            <button type="button" className="secondary" onClick={() => addEditorialBlock("text")}>+ Bloc de texte</button>
            <button type="button" className="secondary" onClick={() => addEditorialBlock("quote")}>+ Citation</button>
            <label className="publication-file-button">+ Créer une galerie<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={uploading.length > 0 && isSuperAdmin && !form.organization_id} onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }} /></label>
            <label className="publication-file-button publication-file-button--individual">+ Photo / bannière<input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading.length > 0 && isSuperAdmin && !form.organization_id} onChange={(e) => { const file = e.target.files?.[0]; if (file) uploadImage(file, makeId(), "block"); e.target.value = ""; }} /></label>
          </div>
        </div>
        {form.media_blocks.map((block, index) => (
          <section className="publication-media-editor" key={block.local_id}>
            <div className="publication-media-editor-head"><strong>{block.type === "text" ? "Bloc de texte " + (index + 1) : block.type === "quote" ? "Citation " + (index + 1) : block.type === "gallery" || block.type === "carousel" || block.type === "mosaic" ? "Bloc de galerie " + (index + 1) : "Photo " + (index + 1)}</strong><button type="button" className="danger" onClick={() => removeBlock(block.local_id)}>Retirer</button></div>
            {block.type === "text" || block.type === "quote" ? <>
              {block.type === "text" && <label>Titre du bloc<input value={block.heading || ""} onChange={(e) => updateBlock(block.local_id, "heading", e.target.value)} placeholder="Titre facultatif" /></label>}
              <label>{block.type === "quote" ? "Citation" : "Texte"}<textarea rows="4" value={block.text || ""} onChange={(e) => updateBlock(block.local_id, "text", e.target.value)} placeholder={block.type === "quote" ? "Écrivez votre citation…" : "Rédigez ce passage de la publication…"} /></label>
              {block.type === "quote" && <label>Auteur / source<input value={block.attribution || ""} onChange={(e) => updateBlock(block.local_id, "attribution", e.target.value)} placeholder="Nom ou source de la citation" /></label>}
            </> : block.type === "gallery" || block.type === "carousel" || block.type === "mosaic" ? <>
              <div className="publication-gallery-editor-preview">{(block.images || []).map((image, imageIndex) => <div key={imageIndex}><img src={image.preview_url || image.image_url} alt={"Photo " + (imageIndex + 1)} /><label className="publication-image-caption">Texte sur cette photo<input value={image.caption || ""} onChange={(e) => updateGalleryImage(block.local_id, imageIndex, e.target.value)} placeholder={"Légende photo " + (imageIndex + 1)} /></label></div>)}</div>
              <div className="publication-layout-controls">
                <label>Présentation<select value={block.layout || "grid"} onChange={(e) => updateBlock(block.local_id, "layout", e.target.value)}><option value="grid">Grille rectangulaire</option><option value="mosaic">Mosaïque éditoriale</option><option value="carousel">Carrousel défilant</option></select></label>
                {block.layout === "grid" ? <label>Colonnes<select value={block.columns || 3} onChange={(e) => updateBlock(block.local_id, "columns", Number(e.target.value))}><option value="2">2 colonnes</option><option value="3">3 colonnes</option><option value="4">4 colonnes</option></select></label> : <label>Sens du défilement<select value={block.direction || "ltr"} onChange={(e) => updateBlock(block.local_id, "direction", e.target.value)}><option value="ltr">De gauche à droite</option><option value="rtl">De droite à gauche</option></select></label>}
                <label>Défilement automatique<select value={block.autoplay ? "yes" : "no"} onChange={(e) => updateBlock(block.local_id, "autoplay", e.target.value === "yes")}><option value="no">Non, manuel</option><option value="yes">Oui</option></select></label>
              </div>
              <label>Légende commune<textarea rows="3" value={block.caption || ""} onChange={(e) => updateBlock(block.local_id, "caption", e.target.value)} placeholder="Une seule légende pour toutes les photos de cette galerie…" /></label>
              <label>Texte superposé à toute la galerie<textarea rows="2" value={block.overlay_text || ""} onChange={(e) => updateBlock(block.local_id, "overlay_text", e.target.value)} placeholder="Titre ou message affiché sur les photos…" /></label>
              <div className="publication-layout-controls">
                <label>Position du texte<select value={block.overlay_position || "bottom-left"} onChange={(e) => updateBlock(block.local_id, "overlay_position", e.target.value)}>{["top-left","top-center","top-right","center","bottom-left","bottom-center","bottom-right"].map((v) => <option key={v} value={v}>{({ "top-left":"Haut gauche","top-center":"Haut centre","top-right":"Haut droite","center":"Centre","bottom-left":"Bas gauche","bottom-center":"Bas centre","bottom-right":"Bas droite" })[v]}</option>)}</select></label>
                <label>Couleur du texte<select value={block.overlay_color || "light"} onChange={(e) => updateBlock(block.local_id, "overlay_color", e.target.value)}><option value="light">Blanc</option><option value="dark">Foncé</option></select></label>
                <label>Fond du texte<select value={block.overlay_background || "dark"} onChange={(e) => updateBlock(block.local_id, "overlay_background", e.target.value)}><option value="dark">Noir transparent</option><option value="light">Blanc transparent</option><option value="green">Vert ECART</option><option value="none">Sans fond</option></select></label>
              </div>
              <div className="publication-layout-controls publication-overlay-coordinates">
                <label>Position horizontale du texte ({block.overlay_x ?? 22} %)<input type="range" min="0" max="100" value={block.overlay_x ?? 22} onChange={(e) => updateBlock(block.local_id, "overlay_x", Number(e.target.value))} /></label>
                <label>Position verticale du texte ({block.overlay_y ?? 82} %)<input type="range" min="0" max="100" value={block.overlay_y ?? 82} onChange={(e) => updateBlock(block.local_id, "overlay_y", Number(e.target.value))} /></label>
              </div>
              <div className="publication-layout-controls">
                <label>Position de la galerie<select value={block.image_position || "center"} onChange={(e) => updateBlock(block.local_id, "image_position", e.target.value)}><option value="left">À gauche</option><option value="center">Centrée</option><option value="right">À droite</option></select></label>
                <label>Taille de la galerie<select value={block.image_size || "full"} onChange={(e) => updateBlock(block.local_id, "image_size", e.target.value)}><option value="small">Petite</option><option value="medium">Moyenne</option><option value="large">Grande</option><option value="full">Pleine largeur</option></select></label>
                <label>Position de la légende<select value={block.caption_position || "bottom"} onChange={(e) => updateBlock(block.local_id, "caption_position", e.target.value)}><option value="top">Au-dessus</option><option value="bottom">En dessous</option><option value="left">À gauche</option><option value="right">À droite</option><option value="overlay">Superposée sur les photos</option></select></label>
              </div>
              
            </> : <>
              {block.preview_url && <img className="publication-media-preview" src={block.preview_url} alt={"Aperçu photo " + (index + 1)} />}
              <div className="publication-layout-controls"><label>Taille de la photo<select value={block.image_size || "large"} onChange={(e) => updateBlock(block.local_id, "image_size", e.target.value)}><option value="small">Petite</option><option value="medium">Moyenne</option><option value="large">Grande</option><option value="full">Pleine largeur</option></select></label><label>Position de la photo<select value={block.image_position || "center"} onChange={(e) => updateBlock(block.local_id, "image_position", e.target.value)}><option value="left">À gauche</option><option value="center">Centrée</option><option value="right">À droite</option></select></label><label>Position du texte / légende<select value={block.caption_position || "bottom"} onChange={(e) => updateBlock(block.local_id, "caption_position", e.target.value)}><option value="left">À gauche de la photo</option><option value="right">À droite de la photo</option><option value="top">Au-dessus de la photo</option><option value="bottom">En dessous de la photo</option><option value="overlay">Sur la photo</option></select></label></div>
              <label>Texte associé à cette photo<textarea rows="3" value={block.caption || ""} onChange={(e) => updateBlock(block.local_id, "caption", e.target.value)} placeholder="Décrivez cette photo…" /></label>
              {block.caption_position === "overlay" && <><div className="publication-layout-controls">
                <label>Position du texte<select value={block.overlay_position || "bottom-left"} onChange={(e) => updateBlock(block.local_id, "overlay_position", e.target.value)}>{["top-left","top-center","top-right","center","bottom-left","bottom-center","bottom-right"].map((v) => <option key={v} value={v}>{v}</option>)}</select></label>
                <label>Couleur<select value={block.overlay_color || "light"} onChange={(e) => updateBlock(block.local_id, "overlay_color", e.target.value)}><option value="light">Blanc</option><option value="dark">Foncé</option></select></label>
                <label>Fond<select value={block.overlay_background || "dark"} onChange={(e) => updateBlock(block.local_id, "overlay_background", e.target.value)}><option value="dark">Noir transparent</option><option value="light">Blanc transparent</option><option value="green">Vert ECART</option><option value="none">Sans fond</option></select></label>
              </div>
              <div className="publication-layout-controls publication-overlay-coordinates">
                <label>Position horizontale ({block.overlay_x ?? 22} %)<input type="range" min="0" max="100" value={block.overlay_x ?? 22} onChange={(e) => updateBlock(block.local_id, "overlay_x", Number(e.target.value))} /></label>
                <label>Position verticale ({block.overlay_y ?? 82} %)<input type="range" min="0" max="100" value={block.overlay_y ?? 82} onChange={(e) => updateBlock(block.local_id, "overlay_y", Number(e.target.value))} /></label>
              </div></>}
            </>}
            {uploading.includes(block.local_id) && <small className="publication-uploading">Importation des photos…</small>}
          </section>
        ))}
        <div className="publication-form-row"><label>Catégorie<input maxLength="80" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="Actualité, annonce…" /></label><label>Statut<select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="draft">Brouillon</option><option value="published">Publier maintenant</option><option value="archived">Archiver</option></select></label></div>
        <div className="publication-form-actions"><span>{uploading.length ? uploading.length + " photo(s) en cours d'importation" : isSuperAdmin ? "Gestion multi-organisations" : "Espace de votre organisation uniquement"}</span><button className="primary" disabled={saving || uploading.length > 0 || (!form.organization_name && !isSuperAdmin)}>{saving ? "Enregistrement…" : editing ? "Enregistrer les modifications" : "Enregistrer la publication"}</button></div>
      </form>

      <section className="panel publication-list-panel">
        <div className="publication-list-heading"><div><h2>{isSuperAdmin ? "Toutes les publications" : "Contenus de l'organisation"}</h2><p>{isSuperAdmin ? "Vue centrale de toutes les organisations." : "La liste est limitée à votre organisation."}</p></div><button type="button" className="secondary" onClick={load}>Actualiser</button></div>
        {loading ? <p className="center">Chargement…</p> : !items.length ? <div className="public-empty"><h3>Aucun contenu enregistré</h3><p>Créez votre première publication avec le formulaire ci-dessus.</p></div> : <div className="publication-admin-list">{items.map((item) => <article className="publication-admin-item" key={item.id}><div><span className={"publication-status status-" + item.status}>{statusLabel[item.status]}</span><h3>{item.title}</h3><p>{item.organization_name} · {item.category || "Sans catégorie"}</p><small>Mis à jour le {new Date(item.updated_at).toLocaleDateString("fr-FR")}</small></div><div className="publication-item-actions"><button type="button" className="secondary" onClick={() => edit(item)}>Modifier</button><button type="button" className="danger" onClick={() => remove(item)}>Supprimer</button></div></article>)}</div>}
      </section>
    </div>
  );
}
