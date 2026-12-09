import { useCallback, useEffect, useMemo, useState } from "react";
import { NavLink } from "react-router-dom";
import { api, stockApi, stockRootApi } from "../api.js";
import { useAuth } from "../AuthContext.jsx";

const TABS = ["Vue d'ensemble", "Produits", "Entrepôts", "Stocks", "Péremption", "Mouvements", "Membres"];
const TYPES = [
  ["in", "Entrée"], ["out", "Sortie"], ["transfer", "Transfert"], ["adjustment", "Ajustement"],
];
const rows = (data) => Array.isArray(data) ? data : data?.results || [];
const amount = (value) => Number(value || 0).toLocaleString("fr-FR", { maximumFractionDigits: 3 });

export default function StockManagement({ section = "Vue d'ensemble" }) {
  const { user } = useAuth();
  const isSuperAdmin = Boolean(user?.is_superuser);
  const [organizations, setOrganizations] = useState([]);
  const [organizationId, setOrganizationId] = useState(localStorage.getItem("stock.active_organization") || "");
  const [invitations, setInvitations] = useState([]);
  const tab = section;
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [batches, setBatches] = useState([]);
  const [movements, setMovements] = useState([]);
  const [members, setMembers] = useState([]);
  const [memberCandidates, setMemberCandidates] = useState([]);
  const [roles, setRoles] = useState([]);

  const [modal, setModal] = useState("");
  const [editingProductId, setEditingProductId] = useState("");
  const [editingWarehouseId, setEditingWarehouseId] = useState("");
  const [orgName, setOrgName] = useState("");
  const [productName, setProductName] = useState("");
  const [productSku, setProductSku] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [productType, setProductType] = useState("durable");
  const [trackExpiry, setTrackExpiry] = useState(false);
  const [minimumStock, setMinimumStock] = useState("0");
  const [purchasePrice, setPurchasePrice] = useState("");
  const [categoryName, setCategoryName] = useState("");
  const [unitName, setUnitName] = useState("Pièce");
  const [unitSymbol, setUnitSymbol] = useState("pcs");
  const [warehouseName, setWarehouseName] = useState("");
  const [warehouseCode, setWarehouseCode] = useState("");
  const [movementType, setMovementType] = useState("in");
  const [movementProduct, setMovementProduct] = useState("");
  const [sourceWarehouse, setSourceWarehouse] = useState("");
  const [destinationWarehouse, setDestinationWarehouse] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [reference, setReference] = useState("");
  const [batchNumber, setBatchNumber] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [inviteUserId, setInviteUserId] = useState("");
  const [inviteRole, setInviteRole] = useState("");

  const activeOrganization = useMemo(
    () => organizations.find((item) => item.id === organizationId),
    [organizations, organizationId]
  );

  const loadOrganizations = useCallback(async () => {
    const [orgResponse, inviteResponse] = await Promise.all([
      stockRootApi("/api/organizations/"),
      stockRootApi("/api/organizations/invitations/").catch(() => ({ results: [] })),
    ]);
    const orgList = rows(orgResponse);
    setOrganizations(orgList);
    setInvitations(rows(inviteResponse));
    const saved = localStorage.getItem("stock.active_organization");
    const next = orgList.some((item) => item.id === saved) ? saved : (orgList[0]?.id || "");
    setOrganizationId(next);
    if (next) localStorage.setItem("stock.active_organization", next);
  }, []);

  const loadWorkspace = useCallback(async () => {
    if (!organizationId) {
      setProducts([]); setCategories([]); setUnits([]); setWarehouses([]);
      setInventory([]); setBatches([]); setMovements([]); setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const [p, c, u, w, i, m, b] = await Promise.all([
        stockApi("/products/"), stockApi("/categories/"), stockApi("/units/"),
        stockApi("/warehouses/"), stockApi("/inventory/"), stockApi("/movements/"), stockApi("/batches/?page_size=500"),
      ]);
      setProducts(rows(p)); setCategories(rows(c)); setUnits(rows(u));
      setWarehouses(rows(w)); setInventory(rows(i)); setMovements(rows(m)); setBatches(rows(b));
      setMovementProduct((current) => current || rows(p)[0]?.id || "");
      setSourceWarehouse((current) => current || rows(w)[0]?.id || "");
      setDestinationWarehouse((current) => current || rows(w)[1]?.id || rows(w)[0]?.id || "");
    } catch (e) {
      setError(e.message || "Impossible de charger les données.");
    } finally { setLoading(false); }
  }, [organizationId]);

  useEffect(() => {
    loadOrganizations().catch((e) => setError(e.message || "Impossible de charger les organisations."))
      .finally(() => setLoading(false));
  }, [loadOrganizations]);

  useEffect(() => { if (organizationId) loadWorkspace(); }, [organizationId, loadWorkspace]);

  const loadMembers = async () => {
    try {
      const [memberResponse, roleResponse, candidateResponse] = await Promise.all([
        stockApi("/members/"),
        stockApi("/roles/"),
        api("/organizations/stock-member-candidates/?organization_id=" + encodeURIComponent(organizationId)).catch(() => []),
      ]);
      const memberList = rows(memberResponse);
      const roleList = rows(roleResponse);
      const candidateList = rows(candidateResponse);
      setMembers(memberList);
      setRoles(roleList);
      setMemberCandidates(candidateList);
      setInviteRole(roleList.find((item) => item.name === "Opérateur")?.id || roleList[0]?.id || "");
    } catch (e) {
      setError(e.message || "La gestion des membres est réservée aux administrateurs.");
    }
  };
  useEffect(() => { if (tab === "Membres" && organizationId) loadMembers(); }, [tab, organizationId]);

  const run = async (task, success) => {
    setBusy(true); setError(""); setMessage("");
    try {
      await task();
      if (success) setMessage(success);
      await loadWorkspace();
    } catch (e) { setError(e.message || "Une erreur est survenue."); }
    finally { setBusy(false); }
  };

  const createOrg = () => run(async () => {
    if (!orgName.trim()) throw new Error("Le nom de l'organisation est obligatoire.");
    const created = await stockRootApi("/api/organizations/", { method: "POST", body: { name: orgName.trim() } });
    setOrgName(""); localStorage.setItem("stock.active_organization", created.id);
    setOrganizations((current) => [...current, created]); setOrganizationId(created.id);
  }, "Organisation créée. Vous êtes son administrateur.");

  const createCategory = () => run(async () => {
    if (!categoryName.trim()) throw new Error("Saisissez un nom de catégorie.");
    await stockApi("/categories/", { method: "POST", body: { name: categoryName.trim() } });
    setCategoryName("");
  }, "Catégorie créée.");

  const createUnit = () => run(async () => {
    if (!unitName.trim() || !unitSymbol.trim()) throw new Error("Le nom et le symbole de l'unité sont obligatoires.");
    await stockApi("/units/", { method: "POST", body: { name: unitName.trim(), symbol: unitSymbol.trim() } });
  }, "Unité créée.");

  const createProduct = () => run(async () => {
    if (!productName.trim() || !productSku.trim()) throw new Error("Le nom et la référence sont obligatoires.");
    let unit = units.find((item) => item.id === products.find((entry) => entry.id === editingProductId)?.unit) || units[0];
    if (!unit) unit = await stockApi("/units/", { method: "POST", body: { name: "Pièce", symbol: "pcs" } });
    const path = editingProductId ? "/products/" + editingProductId + "/" : "/products/";
    await stockApi(path, { method: editingProductId ? "PATCH" : "POST", body: {
      name: productName.trim(), sku: productSku.trim(), unit: unit.id, category: productCategory || null,
      minimum_stock: minimumStock || "0", ...(purchasePrice.trim() !== "" ? { purchase_price: purchasePrice } : {}), product_type: productType, track_expiry: productType === "consumable" && trackExpiry, is_active: true,
    }});
    setProductName(""); setProductSku(""); setMinimumStock("0"); setPurchasePrice(""); setProductCategory(""); setProductType("durable"); setTrackExpiry(false); setEditingProductId(""); setModal("");
  }, editingProductId ? "Produit modifié." : "Produit enregistré.");
  const createWarehouse = () => run(async () => {
    if (!warehouseName.trim() || !warehouseCode.trim()) throw new Error("Le nom et le code du dépôt sont obligatoires.");
    const path = editingWarehouseId ? "/warehouses/" + editingWarehouseId + "/" : "/warehouses/";
    await stockApi(path, { method: editingWarehouseId ? "PATCH" : "POST", body: {
      name: warehouseName.trim(), code: warehouseCode.trim(), warehouse_type: warehouses.find((item) => item.id === editingWarehouseId)?.warehouse_type || "local", is_active: true,
    }});
    setWarehouseName(""); setWarehouseCode(""); setEditingWarehouseId(""); setModal("");
  }, editingWarehouseId ? "Entrepôt modifié." : "Entrepôt créé.");
  const createMovement = () => run(async () => {
    const qty = Number(quantity.replace(",", "."));
    if (!movementProduct || !Number.isFinite(qty) || qty <= 0) throw new Error("Sélectionnez un produit et une quantité positive.");
    if ((movementType === "in" || movementType === "adjustment") && !destinationWarehouse) throw new Error("Sélectionnez l'entrepôt destination.");
    if ((movementType === "out" || movementType === "transfer") && !sourceWarehouse) throw new Error("Sélectionnez l'entrepôt source.");
    if (movementType === "transfer" && (!destinationWarehouse || destinationWarehouse === sourceWarehouse)) throw new Error("Les entrepôts source et destination doivent être différents.");
    const selectedProduct = products.find((p) => p.id === movementProduct);
    if ((movementType === "in" || movementType === "adjustment") && selectedProduct?.track_expiry && !expiryDate) throw new Error("La date de péremption est obligatoire pour ce produit.");
    const payload = {
      product: movementProduct, movement_type: movementType, quantity: qty.toFixed(3),
      reference: reference.trim(), batch_number: batchNumber.trim(), ...(expiryDate ? { expiry_date: expiryDate } : {}),
      ...(movementType === "in" || movementType === "adjustment" || movementType === "transfer" ? { destination_warehouse: destinationWarehouse } : {}),
      ...(movementType === "out" || movementType === "transfer" ? { source_warehouse: sourceWarehouse } : {}),
    };
    const movement = await stockApi("/movements/", { method: "POST", body: payload });
    await stockApi("/movements/" + movement.id + "/validate/", { method: "POST", body: {} });
    setQuantity("1"); setReference(""); setBatchNumber(""); setExpiryDate(""); setModal("");
  }, "Mouvement validé et stock actualisé.");

  const inviteMember = () => run(async () => {
    if (!/^[0-9a-f-]{36}$/i.test(inviteUserId.trim())) throw new Error("L'identifiant du compte doit être un UUID.");
    await stockApi("/members/", { method: "POST", body: {
      user_id: inviteUserId.trim(), ...(inviteRole ? { role_id: inviteRole } : {}),
    }});
    setInviteUserId(""); setModal(""); await loadMembers();
  }, "Invitation créée. Le membre devra l'accepter.");

  const acceptInvitation = async (id) => {
    setBusy(true); setError("");
    try {
      await stockRootApi("/api/organizations/invitations/" + id + "/accept/", { method: "POST", body: {} });
      await loadOrganizations();
      setMessage("Invitation acceptée. L'organisation est maintenant disponible.");
    } catch (e) { setError(e.message || "Impossible d'accepter l'invitation."); }
    finally { setBusy(false); }
  };

  const lowStock = inventory.filter((item) => {
    const product = products.find((entry) => entry.id === item.product);
    return product && Number(item.available_quantity) <= Number(product.minimum_stock);
  }).length;
  const stockValue = inventory.reduce((sum, item) => {
    const product = products.find((entry) => entry.id === item.product);
    return sum + Number(item.quantity || 0) * Number(product?.purchase_price || 0);
  }, 0);
  const expiredBatches = batches.filter((b) => b.is_expired && Number(b.quantity_remaining) > 0);
  const soonExpiringBatches = batches.filter((b) => {
    if (!b.expiry_date || b.is_expired || Number(b.quantity_remaining) <= 0) return false;
    const days = (new Date(b.expiry_date + "T00:00:00").getTime() - Date.now()) / 86400000;
    return days >= 0 && days <= 30;
  });
  const movementTypes = [
    { key: "in", label: "Entrées" }, { key: "out", label: "Sorties" },
    { key: "transfer", label: "Transferts" }, { key: "adjustment", label: "Ajustements" },
  ].map((item) => ({ ...item, count: movements.filter((m) => m.movement_type === item.key).length }));
  const maxMovementCount = Math.max(1, ...movementTypes.map((item) => item.count));
  const eligibleMemberCandidates = memberCandidates.filter(
    (candidate) => !members.some((member) => String(member.user_id) === String(candidate.id))
  );

  const pageDescriptions = {
    "Vue d'ensemble": "Indicateurs clés et état général du stock de l'organisation.",
    "Produits": "Catalogue des articles, catégories, unités et seuils minimums.",
    "Entrepôts": "Gestion des lieux de stockage et de leurs informations.",
    "Stocks": "Quantités physiques, réservées et disponibles par entrepôt.",
    "Péremption": "Suivi des lots périmés et des dates de péremption à venir.",
    "Mouvements": "Enregistrement et historique des entrées, sorties, transferts et ajustements.",
    "Membres": "Membres autorisés et invitations de cette organisation.",
  };

  return (
    <div className="stock-page">
      <div className="stock-hero">
        <div><span className="stock-eyebrow">ESPACE MÉTIER · {section.toUpperCase()}</span><h1>{section === "Vue d'ensemble" ? "Tableau de bord Stock" : section}</h1><p>{pageDescriptions[section]}</p></div>
        <div className="stock-hero-mark">▦</div>
      </div>

      {error && <div className="stock-alert error">{error}</div>}
      {message && <div className="stock-alert success">{message}</div>}

      <section className="stock-panel">
        <div className="stock-panel-heading"><div><span className="stock-eyebrow">ESPACE MULTI-ORGANISATIONS</span><h2>Organisation active</h2></div></div>
        <div className="stock-org-row">
          <select value={organizationId} onChange={(e) => { const id = e.target.value; setOrganizationId(id); if (id) localStorage.setItem("stock.active_organization", id); }}>
            <option value="">Sélectionner une organisation</option>
            {organizations.map((org) => <option key={org.id} value={org.id}>{org.name}</option>)}
          </select>
          {isSuperAdmin && <><input value={orgName} onChange={(e) => setOrgName(e.target.value)} placeholder="Nom de la nouvelle organisation" />
          <button onClick={createOrg} disabled={busy || !orgName.trim()}>Créer</button></>}
        </div>
        {invitations.length > 0 && <div className="stock-invitations"><strong>Invitations reçues</strong>{invitations.map((invite) => <div className="stock-invitation" key={invite.id}><span>{invite.organization_name}</span><button className="small-button" disabled={busy} onClick={() => acceptInvitation(invite.id)}>Accepter</button></div>)}</div>}
      </section>

      {!activeOrganization ? (
        <section className="stock-empty"><h2>Aucune organisation active</h2><p>Votre compte doit être affecté à une organisation par le superadministrateur.</p></section>
      ) : (
        <>
          {loading ? <div className="stock-empty">Chargement des données…</div> : null}

          {!loading && tab === TABS[0] && <div className="stock-content">
            <h2>{activeOrganization.name}</h2>
            <div className="stock-stats stock-dashboard-stats">
              <article><span>Produits actifs</span><strong>{products.filter((p) => p.is_active).length}</strong><small>Références dans le catalogue</small></article>
              <article><span>Entrepôts</span><strong>{warehouses.length}</strong><small>Lieux de stockage</small></article>
              <article><span>Lignes de stock</span><strong>{inventory.length}</strong><small>Enregistrements d'inventaire</small></article>
              <article className={lowStock ? "warning" : ""}><span>Alertes stock minimum</span><strong>{lowStock}</strong><small>Articles sous le seuil</small></article>
              <article className={soonExpiringBatches.length || expiredBatches.length ? "warning" : ""}><span>Alertes péremption</span><strong>{soonExpiringBatches.length + expiredBatches.length}</strong><small>{expiredBatches.length} périmé(s) · {soonExpiringBatches.length} bientôt périmé(s)</small></article>
              <article><span>Valeur indicative</span><strong>{stockValue.toLocaleString("fr-FR", { maximumFractionDigits: 0 })}</strong><small>Selon les prix d'achat renseignés</small></article>
            </div>
            <div className="stock-analytics-grid">
              <section className="stock-panel stock-chart-panel"><div className="stock-panel-heading"><div><h3>Répartition des mouvements</h3><p>Opérations enregistrées par type</p></div></div>
                <div className="stock-bars">{movementTypes.map((item) => <div className="stock-bar-row" key={item.key}><span>{item.label}</span><div className="stock-bar-track"><i style={{ width: ((item.count / maxMovementCount) * 100) + "%" }} /></div><strong>{item.count}</strong></div>)}</div>
              </section>
              <section className="stock-panel stock-chart-panel"><div className="stock-panel-heading"><div><h3>État des alertes</h3><p>Surveillance des niveaux et des lots</p></div></div>
                <div className="stock-alert-summary"><div><span className="stock-alert-dot danger" /><span>Stock minimum</span><strong>{lowStock}</strong></div><div><span className="stock-alert-dot warning" /><span>Bientôt périmés</span><strong>{soonExpiringBatches.length}</strong></div><div><span className="stock-alert-dot expired" /><span>Lots périmés</span><strong>{expiredBatches.length}</strong></div></div>
              </section>
            </div>
            <section className="stock-panel"><div className="stock-panel-heading"><div><h3>Derniers mouvements</h3><p>Les huit opérations les plus récentes.</p></div><NavLink to="/stock/movements">Voir tous les mouvements →</NavLink></div><StockTable headers={["Date", "Type", "Référence", "Quantité", "Statut"]} data={movements.slice(0, 8).map((m) => [new Date(m.created_at).toLocaleString("fr-FR"), m.movement_type, m.reference || "—", m.quantity, m.status])} /></section>
          </div>}

          {!loading && tab === "Produits" && <div className="stock-content">
            <section className="stock-panel"><div className="stock-panel-heading"><div><h2>Catalogue des produits ({products.length})</h2><p>Références enregistrées dans cette organisation.</p></div><button className="stock-primary-button" onClick={() => { setEditingProductId(""); setProductName(""); setProductSku(""); setProductCategory(""); setProductType("durable"); setTrackExpiry(false); setMinimumStock("0"); setPurchasePrice(""); setModal("product"); }}>+ Ajouter un produit</button></div><StockTable headers={["Produit", "Référence", "Type", "Catégorie", "Seuil minimum", "Actions"]} data={products.map((item) => [item.name, item.sku, item.product_type === "consumable" ? "Consommable" : "Non consommable", categories.find((c) => c.id === item.category)?.name || "—", item.minimum_stock, <div className="stock-record-actions"><button className="small-button" onClick={() => { setProductName(item.name); setProductSku(item.sku); setProductCategory(item.category || ""); setProductType(item.product_type || "durable"); setTrackExpiry(Boolean(item.track_expiry)); setMinimumStock(item.minimum_stock); setPurchasePrice(item.purchase_price ?? ""); setEditingProductId(item.id); setModal("product"); }}>Modifier</button><button className="small-button danger" onClick={() => { if (window.confirm("Confirmer la suppression de ce produit ?")) run(async () => stockApi("/products/" + item.id + "/", { method: "DELETE" }), "Produit supprimé."); }}>Supprimer</button></div>])} /></section>
            {modal === "product" && <div className="stock-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(""); }}><section className="stock-modal" role="dialog" aria-modal="true"><div className="stock-modal-heading"><h2>{editingProductId ? "Modifier le produit" : "Ajouter un produit"}</h2><button className="stock-modal-close" onClick={() => setModal("")} aria-label="Fermer">×</button></div><div className="stock-form-grid">
              <input value={productName} onChange={(e) => setProductName(e.target.value)} placeholder="Nom du produit" />
              <input value={productSku} onChange={(e) => setProductSku(e.target.value)} placeholder="Référence / SKU" />
              <select value={productCategory} onChange={(e) => setProductCategory(e.target.value)}><option value="">Sans catégorie</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
              <select value={productType} onChange={(e) => { setProductType(e.target.value); if (e.target.value !== "consumable") setTrackExpiry(false); }}><option value="durable">Non consommable</option><option value="consumable">Consommable</option></select>
              {productType === "consumable" && <label className="stock-inline-check"><input type="checkbox" checked={trackExpiry} onChange={(e) => setTrackExpiry(e.target.checked)} /> Suivre la date de péremption par lot</label>}
              <input type="number" min="0" step="0.001" value={minimumStock} onChange={(e) => setMinimumStock(e.target.value)} placeholder="Stock minimum" />
              <input type="number" min="0" step="0.01" value={purchasePrice} onChange={(e) => setPurchasePrice(e.target.value)} placeholder="Prix d’achat" />
              <div className="stock-modal-actions"><button className="secondary" onClick={() => setModal("")}>Annuler</button><button disabled={busy} onClick={createProduct}>{editingProductId ? "Enregistrer les modifications" : "Enregistrer le produit"}</button></div>
            </div></section></div>}
            <section className="stock-panel"><h2>Catégories et unités</h2><div className="stock-form-grid">
              <input value={categoryName} onChange={(e) => setCategoryName(e.target.value)} placeholder="Nouvelle catégorie" />
              <button disabled={busy} onClick={createCategory}>Créer catégorie</button>
              <input value={unitName} onChange={(e) => setUnitName(e.target.value)} placeholder="Nom unité" />
              <input value={unitSymbol} onChange={(e) => setUnitSymbol(e.target.value)} placeholder="Symbole" />
              <button disabled={busy} onClick={createUnit}>Créer unité</button>
            </div></section>

          </div>}

          {!loading && tab === "Entrepôts" && <div className="stock-content">
            <section className="stock-panel"><div className="stock-panel-heading"><div><h2>Entrepôts ({warehouses.length})</h2><p>Lieux de stockage de l'organisation.</p></div><button className="stock-primary-button" onClick={() => { setEditingWarehouseId(""); setWarehouseName(""); setWarehouseCode(""); setModal("warehouse"); }}>+ Ajouter un entrepôt</button></div>
              <StockTable headers={["Nom", "Code", "Type", "Actions"]} data={warehouses.map((item) => [item.name, item.code, item.warehouse_type, <div className="stock-record-actions"><button className="small-button" onClick={() => { setWarehouseName(item.name); setWarehouseCode(item.code); setEditingWarehouseId(item.id); setModal("warehouse"); }}>Modifier</button><button className="small-button danger" onClick={() => { if (window.confirm("Confirmer la suppression de cet entrepôt ?")) run(async () => stockApi("/warehouses/" + item.id + "/", { method: "DELETE" }), "Entrepôt supprimé."); }}>Supprimer</button></div>])} />
            </section>
            {modal === "warehouse" && <div className="stock-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(""); }}><section className="stock-modal" role="dialog" aria-modal="true"><div className="stock-modal-heading"><h2>{editingWarehouseId ? "Modifier l'entrepôt" : "Ajouter un entrepôt"}</h2><button className="stock-modal-close" onClick={() => setModal("")} aria-label="Fermer">×</button></div><div className="stock-form-grid">
              <input value={warehouseName} onChange={(e) => setWarehouseName(e.target.value)} placeholder="Nom du dépôt" />
              <input value={warehouseCode} onChange={(e) => setWarehouseCode(e.target.value)} placeholder="Code unique" />
              <div className="stock-modal-actions"><button className="secondary" onClick={() => setModal("")}>Annuler</button><button disabled={busy} onClick={createWarehouse}>Enregistrer</button></div>
            </div></section></div>}
          </div>}

          {!loading && tab === "Stocks" && <section className="stock-panel stock-content"><h2>Inventaire disponible</h2><StockTable headers={["Produit", "Référence", "Entrepôt", "Quantité", "Réservée", "Disponible"]} data={inventory.map((i) => [i.product_name, i.product_sku, i.warehouse_name, i.quantity, i.reserved_quantity, i.available_quantity])} /></section>}

          {!loading && tab === "Péremption" && <div className="stock-content"><section className="stock-panel"><h2>Lots bientôt périmés (30 jours)</h2><StockTable headers={["Produit", "Dépôt", "Lot", "Péremption", "Quantité restante"]} data={batches.filter((b) => b.expiry_date && b.expiry_date >= new Date().toISOString().slice(0,10) && b.expiry_date <= new Date(Date.now()+30*86400000).toISOString().slice(0,10) && Number(b.quantity_remaining)>0).map((b) => [b.product_name,b.warehouse_name,b.batch_number || "—",b.expiry_date,b.quantity_remaining])} /></section><section className="stock-panel"><h2>Lots périmés</h2><StockTable headers={["Produit", "Dépôt", "Lot", "Péremption", "Quantité restante"]} data={batches.filter((b) => b.is_expired && Number(b.quantity_remaining)>0).map((b) => [b.product_name,b.warehouse_name,b.batch_number || "—",b.expiry_date,b.quantity_remaining])} /></section></div>}

          {!loading && tab === "Mouvements" && <div className="stock-content">
            <section className="stock-panel"><div className="stock-panel-heading"><div><h2>Historique des mouvements ({movements.length})</h2><p>Entrées, sorties, transferts et ajustements.</p></div><button className="stock-primary-button" onClick={() => setModal("movement")}>+ Nouveau mouvement</button></div><StockTable headers={["Date", "Produit", "Type", "Référence", "Quantité", "Statut"]} data={movements.map((m) => [new Date(m.created_at).toLocaleString("fr-FR"), products.find((p) => p.id === m.product)?.name || "—", m.movement_type, m.reference || "—", m.quantity, m.status])} /></section>
            {modal === "movement" && <div className="stock-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(""); }}><section className="stock-modal" role="dialog" aria-modal="true"><div className="stock-modal-heading"><h2>Nouveau mouvement</h2><button className="stock-modal-close" onClick={() => setModal("")} aria-label="Fermer">×</button></div><div className="stock-form-grid">
              <select value={movementType} onChange={(e) => setMovementType(e.target.value)}>{TYPES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
              <select value={movementProduct} onChange={(e) => setMovementProduct(e.target.value)}><option value="">Produit</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku})</option>)}</select>
              {(movementType === "out" || movementType === "transfer") && <select value={sourceWarehouse} onChange={(e) => setSourceWarehouse(e.target.value)}><option value="">Entrepôt source</option>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>}
              {(movementType !== "out") && <select value={destinationWarehouse} onChange={(e) => setDestinationWarehouse(e.target.value)}><option value="">Entrepôt destination</option>{warehouses.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>}
              <input type="number" min="0.001" step="0.001" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="Quantité" />
              {(movementType === "in" || movementType === "adjustment") && products.find((p) => p.id === movementProduct)?.track_expiry && <><input value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} placeholder="Numéro de lot" /><input type="date" value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} aria-label="Date de péremption" /></>}
              <input value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Référence" />
              <div className="stock-modal-actions"><button className="secondary" onClick={() => setModal("")}>Annuler</button><button disabled={busy || !products.length || !warehouses.length} onClick={createMovement}>Créer et valider</button></div>
            </div></section></div>}
          </div>}

          {!loading && tab === "Membres" && <div className="stock-content">
            <section className="stock-panel"><div className="stock-panel-heading"><div><h2>Membres ({members.length})</h2><p>Accès à l'espace de cette organisation.</p></div><button className="stock-primary-button" onClick={() => setModal("member")}>+ Inviter un membre</button></div><StockTable headers={["Membre", "E-mail", "Statut", "Rôles"]} data={members.map((m) => { const account = memberCandidates.find((candidate) => String(candidate.id) === String(m.user_id)); return [account?.full_name || m.user_id, account?.email || "—", m.status, (m.roles || []).map((r) => r.name).join(", ")]; })} /></section>
            {modal === "member" && <div className="stock-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setModal(""); }}><section className="stock-modal" role="dialog" aria-modal="true"><div className="stock-modal-heading"><h2>Inviter un membre</h2><button className="stock-modal-close" onClick={() => setModal("")} aria-label="Fermer">×</button></div><p className="stock-muted">Choisissez un compte déjà créé, actif et affecté au service Stock de cette organisation.</p><div className="stock-form-grid">
              <select value={inviteUserId} onChange={(e) => setInviteUserId(e.target.value)}>
                <option value="">Sélectionner un membre</option>
                {eligibleMemberCandidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.full_name || candidate.email} — {candidate.email}</option>)}
              </select>
              <select value={inviteRole} onChange={(e) => setInviteRole(e.target.value)}><option value="">Rôle par défaut</option>{roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select>
              {!eligibleMemberCandidates.length && <p className="stock-muted">Aucun compte éligible à ajouter. Vérifiez que les comptes sont approuvés et affectés à cette organisation et au service Stock.</p>}
              <div className="stock-modal-actions"><button className="secondary" onClick={() => setModal("")}>Annuler</button><button disabled={busy || !inviteUserId || !eligibleMemberCandidates.length} onClick={inviteMember}>Envoyer l'invitation</button></div>
            </div></section></div>}
          </div>}
        </>
      )}
    </div>
  );
}

function StockTable({ headers, data }) {
  if (!data.length) return <p className="stock-muted">Aucune donnée à afficher pour le moment.</p>;
  return <div className="stock-table-wrap"><table className="stock-table"><thead><tr>{headers.map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{data.map((row, index) => <tr key={index}>{row.map((value, cell) => <td key={cell}>{value ?? "—"}</td>)}</tr>)}</tbody></table></div>;
}
