import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";

import { useAuth } from "../context/AuthContext";
import { Screen } from "../lib/ui";
import {
  acceptInvitation,
  createOrganization,
  getActiveOrganizationId,
  listInvitations,
  listOrganizations,
  Organization,
  setActiveOrganizationId,
  stockApi,
} from "../lib/stockApi";

type Page<T> = { count: number; results: T[] };
type Product = {
  id: string; name: string; sku: string; unit: string;
  minimum_stock: string; purchase_price: string; sale_price: string; is_active: boolean;
};
type Unit = { id: string; name: string; symbol: string };
type Warehouse = { id: string; name: string; code: string; warehouse_type: string };
type InventoryRow = {
  id: string; product: string; product_name: string; product_sku: string;
  warehouse: string; warehouse_name: string; quantity: string;
  reserved_quantity: string; available_quantity: string;
};
type Movement = {
  id: string; product: string; movement_type: string; quantity: string;
  status: string; reference: string; created_at: string;
};
type Member = {
  id: string; user_id: string; status: string;
  roles: { id: string; name: string }[];
};
type Role = { id: string; name: string; description: string };

type Tab = "dashboard" | "products" | "warehouses" | "inventory" | "movements" | "members";

const TABS: { key: Tab; label: string }[] = [
  { key: "dashboard", label: "Accueil" },
  { key: "products", label: "Produits" },
  { key: "warehouses", label: "Dépôts" },
  { key: "inventory", label: "Stocks" },
  { key: "movements", label: "Mouvements" },
  { key: "members", label: "Membres" },
];

function ActionButton({
  label, onPress, secondary = false, disabled = false,
}: {
  label: string; onPress: () => void; secondary?: boolean; disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, secondary && styles.secondaryButton, disabled && styles.disabled]}
    >
      <Text style={[styles.buttonText, secondary && styles.secondaryButtonText]}>{label}</Text>
    </Pressable>
  );
}

function Field({
  value, onChangeText, placeholder, keyboardType,
}: {
  value: string; onChangeText: (value: string) => void;
  placeholder: string; keyboardType?: "default" | "decimal-pad" | "email-address";
}) {
  return (
    <TextInput
      value={value}
      onChangeText={onChangeText}
      placeholder={placeholder}
      placeholderTextColor="#94a3b8"
      keyboardType={keyboardType ?? "default"}
      style={styles.input}
    />
  );
}

function Item({ title, detail, onPress }: {
  title: string; detail: string; onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.item}>
      <View style={{ flex: 1 }}>
        <Text style={styles.itemTitle}>{title}</Text>
        <Text style={styles.itemDetail}>{detail}</Text>
      </View>
      {onPress ? <Text style={styles.itemArrow}>›</Text> : null}
    </Pressable>
  );
}

export default function StockScreen() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const isSuperAdmin = Boolean(user?.is_superuser);

  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [organizationId, setOrganizationId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");

  const [products, setProducts] = useState<Product[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [warehouses, setWarehouses] = useState<Warehouse[]>([]);
  const [inventory, setInventory] = useState<InventoryRow[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [invitations, setInvitations] = useState<{ id: string; organization_id: string; organization_name: string }[]>([]);

  const [organizationName, setOrganizationName] = useState("");
  const [editingProductId, setEditingProductId] = useState("");
  const [editingWarehouseId, setEditingWarehouseId] = useState("");
  const [productName, setProductName] = useState("");
  const [productSku, setProductSku] = useState("");
  const [minimumStock, setMinimumStock] = useState("0");
  const [purchasePrice, setPurchasePrice] = useState("0");
  const [salePrice, setSalePrice] = useState("0");
  const [warehouseName, setWarehouseName] = useState("");
  const [warehouseCode, setWarehouseCode] = useState("");
  const [movementType, setMovementType] = useState<"in" | "out" | "transfer" | "adjustment">("in");
  const [quantity, setQuantity] = useState("1");
  const [selectedProduct, setSelectedProduct] = useState("");
  const [sourceWarehouse, setSourceWarehouse] = useState("");
  const [destinationWarehouse, setDestinationWarehouse] = useState("");
  const [reference, setReference] = useState("");
  const [inviteUserId, setInviteUserId] = useState("");

  const activeOrganization = useMemo(
    () => organizations.find((item) => item.id === organizationId) ?? null,
    [organizations, organizationId]
  );

  const refreshWorkspace = useCallback(async () => {
    if (!organizationId) return;
    setLoading(true);
    setError("");
    try {
      const [productPage, unitPage, warehousePage, inventoryPage, movementPage] =
        await Promise.all([
          stockApi<Page<Product>>("/products/"),
          stockApi<Page<Unit>>("/units/"),
          stockApi<Page<Warehouse>>("/warehouses/"),
          stockApi<Page<InventoryRow>>("/inventory/"),
          stockApi<Page<Movement>>("/movements/"),
        ]);
      setProducts(productPage.results ?? []);
      setUnits(unitPage.results ?? []);
      setWarehouses(warehousePage.results ?? []);
      setInventory(inventoryPage.results ?? []);
      setMovements(movementPage.results ?? []);
      setSelectedProduct((current) => current || productPage.results?.[0]?.id || "");
      setSourceWarehouse((current) => current || warehousePage.results?.[0]?.id || "");
      setDestinationWarehouse((current) => current || warehousePage.results?.[1]?.id || warehousePage.results?.[0]?.id || "");
    } catch (e: any) {
      setError(e?.message ?? "Impossible de charger les données de stock.");
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const [orgs, savedId, pendingInvitations] = await Promise.all([
          listOrganizations(), getActiveOrganizationId(), listInvitations().catch(() => []),
        ]);
        if (!mounted) return;
        setOrganizations(orgs);
        setInvitations(pendingInvitations);
        const nextId = orgs.some((org) => org.id === savedId) ? savedId : orgs[0]?.id ?? null;
        setOrganizationId(nextId);
        if (nextId) await setActiveOrganizationId(nextId);
      } catch (e: any) {
        if (mounted) setError(e?.message ?? "Impossible de charger les organisations.");
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (organizationId) void refreshWorkspace();
  }, [organizationId, refreshWorkspace]);

  const changeOrganization = async (id: string) => {
    await setActiveOrganizationId(id);
    setOrganizationId(id);
    setTab("dashboard");
  };

  const run = async (task: () => Promise<void>, success?: string) => {
    setWorking(true);
    setError("");
    try {
      await task();
      if (success) Alert.alert("Terminé", success);
      await refreshWorkspace();
    } catch (e: any) {
      const message = e?.message ?? "Une erreur est survenue.";
      setError(message);
      Alert.alert("Opération impossible", message);
    } finally {
      setWorking(false);
    }
  };

  const onCreateOrganization = () => run(async () => {
    const name = organizationName.trim();
    if (!name) throw new Error("Saisissez le nom de l'organisation.");
    const created = await createOrganization({ name });
    const next = [...organizations, created];
    setOrganizations(next);
    await changeOrganization(created.id);
    setOrganizationName("");
  }, "Organisation créée. Vous en êtes l'administrateur.");

  const onCreateProduct = () => run(async () => {
    if (!productName.trim() || !productSku.trim()) throw new Error("Le nom et la référence du produit sont obligatoires.");
    let unit = units.find((candidate) => candidate.id === products.find((item) => item.id === editingProductId)?.unit) || units[0];
    if (!unit) unit = await stockApi<Unit>("/units/", { method: "POST", body: { name: "Pièce", symbol: "pcs" } });
    const path = editingProductId ? "/products/" + editingProductId + "/" : "/products/";
    await stockApi(path, { method: editingProductId ? "PATCH" : "POST", body: { name: productName.trim(), sku: productSku.trim(), unit: unit.id, minimum_stock: minimumStock || "0", purchase_price: purchasePrice || "0", sale_price: salePrice || "0", is_active: true } });
    setProductName(""); setProductSku(""); setMinimumStock("0"); setPurchasePrice("0"); setSalePrice("0"); setEditingProductId("");
  }, editingProductId ? "Produit modifié." : "Produit enregistré.");
  const onCreateWarehouse = () => run(async () => {
    if (!warehouseName.trim() || !warehouseCode.trim()) throw new Error("Le nom et le code du dépôt sont obligatoires.");
    const path = editingWarehouseId ? "/warehouses/" + editingWarehouseId + "/" : "/warehouses/";
    await stockApi(path, { method: editingWarehouseId ? "PATCH" : "POST", body: { name: warehouseName.trim(), code: warehouseCode.trim(), warehouse_type: warehouses.find((item) => item.id === editingWarehouseId)?.warehouse_type || "local", is_active: true } });
    setWarehouseName(""); setWarehouseCode(""); setEditingWarehouseId("");
  }, editingWarehouseId ? "Entrepôt modifié." : "Entrepôt créé.");
  const onCreateMovement = () => run(async () => {
    const amount = Number(quantity.replace(",", "."));
    if (!selectedProduct || !Number.isFinite(amount) || amount <= 0) {
      throw new Error("Sélectionnez un produit et une quantité positive.");
    }
    if (movementType === "transfer" && (!sourceWarehouse || !destinationWarehouse || sourceWarehouse === destinationWarehouse)) {
      throw new Error("Choisissez deux entrepôts différents pour le transfert.");
    }
    if (movementType !== "in" && !sourceWarehouse && movementType !== "adjustment") {
      throw new Error("Aucun entrepôt source disponible.");
    }
    if ((movementType === "in" || movementType === "adjustment") && !destinationWarehouse) {
      throw new Error("Aucun entrepôt de destination disponible.");
    }
    const body: Record<string, unknown> = {
      product: selectedProduct,
      movement_type: movementType,
      quantity: amount.toFixed(3),
      reference: reference.trim(),
    };
    if (movementType === "in" || movementType === "adjustment") body.destination_warehouse = destinationWarehouse;
    if (movementType === "out" || movementType === "transfer") body.source_warehouse = sourceWarehouse;
    if (movementType === "transfer") body.destination_warehouse = destinationWarehouse;
    const created = await stockApi<Movement>("/movements/", { method: "POST", body });
    await stockApi(`/movements/${created.id}/validate/`, { method: "POST", body: {} });
    setQuantity("1"); setReference("");
  }, "Mouvement créé et validé. Le stock a été actualisé.");

  const loadMembers = async () => {
    try {
      const [page, rolePage] = await Promise.all([stockApi<Page<Member>>("/members/"), stockApi<Page<Role>>("/roles/")]);
      setMembers(page.results ?? []);
      setRoles(rolePage.results ?? []);
      setSelectedRoleId((current) => current || rolePage.results?.find((role) => role.name === "Opérateur")?.id || rolePage.results?.[0]?.id || "");
    } catch (e: any) {
      setError(e?.message ?? "Impossible de consulter les membres. Cette fonction est réservée aux administrateurs.");
    }
  };

  useEffect(() => {
    if (tab === "members" && organizationId) void loadMembers();
  }, [tab, organizationId]);

  const onAcceptInvitation = async (id: string) => {
    setWorking(true); setError("");
    try {
      await acceptInvitation(id);
      const [orgs, pending] = await Promise.all([listOrganizations(), listInvitations()]);
      setOrganizations(orgs); setInvitations(pending);
      if (!organizationId && orgs.length > 0) await changeOrganization(orgs[0].id);
      Alert.alert("Invitation acceptée", "Vous avez maintenant accès à cette organisation.");
    } catch (e: any) {
      const message = e?.message ?? "Impossible d'accepter cette invitation.";
      setError(message); Alert.alert("Opération impossible", message);
    } finally { setWorking(false); }
  };

  const onInviteMember = () => run(async () => {
    if (!/^[0-9a-f-]{36}$/i.test(inviteUserId.trim())) {
      throw new Error("Saisissez l'identifiant UUID du compte à inviter.");
    }
    await stockApi("/members/", {
      method: "POST", body: { user_id: inviteUserId.trim(), ...(selectedRoleId ? { role_id: selectedRoleId } : {}) },
    });
    setInviteUserId("");
    await loadMembers();
  }, "Invitation enregistrée. Le membre doit accepter son invitation.");

  const lowStockCount = inventory.filter((row) => {
    const product = products.find((item) => item.id === row.product);
    return product && Number(row.available_quantity) <= Number(product.minimum_stock);
  }).length;

  if (!user) return null;

  return (
    <Screen>
      <View style={styles.container}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()}><Text style={styles.back}>‹ Retour</Text></Pressable>
          <Text style={styles.brand}>GESTION DE STOCK</Text>
          <Text style={styles.heading}>Bonjour {user.full_name || user.email}</Text>
          <Text style={styles.subtitle}>Espace multi-organisations sécurisé</Text>
        </View>

        <View style={styles.panel}>
          <Text style={styles.label}>ORGANISATION ACTIVE</Text>
          {organizations.length > 0 ? (
            <View style={styles.orgList}>
              {organizations.map((org) => (
                <Pressable key={org.id} onPress={() => void changeOrganization(org.id)}
                  style={[styles.orgChip, organizationId === org.id && styles.orgChipActive]}>
                  <Text style={[styles.orgChipText, organizationId === org.id && styles.orgChipTextActive]}>{org.name}</Text>
                </Pressable>
              ))}
            </View>
          ) : (
            <Text style={styles.muted}>{isSuperAdmin ? "Vous n'appartenez encore à aucune organisation. Créez votre première organisation." : "Votre compte doit être affecté à une organisation par le superadministrateur."}</Text>
          )}
          {isSuperAdmin && invitations.map((invitation) => (
            <View key={invitation.id} style={styles.invitationCard}>
              <View style={{ flex: 1 }}><Text style={styles.itemTitle}>{invitation.organization_name}</Text><Text style={styles.itemDetail}>Invitation en attente</Text></View>
              <Pressable onPress={() => void onAcceptInvitation(invitation.id)} style={styles.acceptButton}><Text style={styles.acceptText}>Accepter</Text></Pressable>
            </View>
          ))}
          {isSuperAdmin ? <>
            <Field value={organizationName} onChangeText={setOrganizationName} placeholder="Nom de la nouvelle organisation" />
            <ActionButton label={working ? "Création…" : "Créer une organisation"} onPress={onCreateOrganization} disabled={working || !organizationName.trim()} />
          </> : null}
        </View>

        {activeOrganization ? (
          <>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}>
              {TABS.map((item) => (
                <Pressable key={item.key} onPress={() => setTab(item.key)}
                  style={[styles.tab, tab === item.key && styles.tabActive]}>
                  <Text style={[styles.tabText, tab === item.key && styles.tabTextActive]}>{item.label}</Text>
                </Pressable>
              ))}
            </ScrollView>

            {error ? <Text style={styles.error}>{error}</Text> : null}
            {loading ? <ActivityIndicator size="large" color="#166534" /> : null}

            {!loading && tab === "dashboard" ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>{activeOrganization.name}</Text>
                <View style={styles.stats}>
                  <View style={styles.stat}><Text style={styles.statValue}>{products.length}</Text><Text style={styles.statLabel}>Produits</Text></View>
                  <View style={styles.stat}><Text style={styles.statValue}>{warehouses.length}</Text><Text style={styles.statLabel}>Entrepôts</Text></View>
                  <View style={styles.stat}><Text style={styles.statValue}>{inventory.length}</Text><Text style={styles.statLabel}>Lignes de stock</Text></View>
                  <View style={[styles.stat, styles.statAlert]}><Text style={[styles.statValue, styles.statAlertValue]}>{lowStockCount}</Text><Text style={styles.statLabel}>Alertes</Text></View>
                </View>
                <View style={styles.warningCard}>
                  <Text style={styles.warningValue}>{lowStockCount}</Text>
                  <View style={{ flex: 1 }}><Text style={styles.itemTitle}>Alertes de stock minimum</Text><Text style={styles.itemDetail}>Produits au seuil minimum ou en dessous</Text></View>
                </View>
                <Text style={styles.sectionTitle}>Derniers mouvements</Text>
                {movements.slice(0, 5).map((item) => (
                  <Item key={item.id} title={item.movement_type.toUpperCase() + " · " + item.quantity}
                    detail={item.reference || item.status + " · " + new Date(item.created_at).toLocaleDateString("fr-FR")} />
                ))}
                {movements.length === 0 ? <Text style={styles.muted}>Aucun mouvement enregistré.</Text> : null}
                <ActionButton label="Actualiser les données" secondary onPress={() => void refreshWorkspace()} />
              </View>
            ) : null}

            {!loading && tab === "products" ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Nouveau produit</Text>
                <Field value={productName} onChangeText={setProductName} placeholder="Nom du produit" />
                <Field value={productSku} onChangeText={setProductSku} placeholder="Référence / SKU" />
                <Field value={minimumStock} onChangeText={setMinimumStock} placeholder="Stock minimum" keyboardType="decimal-pad" />
                <Field value={purchasePrice} onChangeText={setPurchasePrice} placeholder="Prix d’achat" keyboardType="decimal-pad" />
                <Field value={salePrice} onChangeText={setSalePrice} placeholder="Prix de vente" keyboardType="decimal-pad" />
                <ActionButton label={editingProductId ? "Enregistrer les modifications" : "Enregistrer le produit"} onPress={onCreateProduct} disabled={working} />
                {editingProductId ? <ActionButton label="Annuler la modification" secondary onPress={() => { setEditingProductId(""); setProductName(""); setProductSku(""); setMinimumStock("0"); }} /> : null}
                <Text style={styles.sectionTitle}>Catalogue ({products.length})</Text>
                {products.map((item) => (
                  <Item key={item.id} title={item.name} detail={`Réf. ${item.sku} · seuil ${item.minimum_stock}`}
                    onPress={() => { setProductName(item.name); setProductSku(item.sku); setMinimumStock(item.minimum_stock); setPurchasePrice(item.purchase_price || "0"); setSalePrice(item.sale_price || "0"); setEditingProductId(item.id); }} />
                ))}
                {products.length === 0 ? <Text style={styles.muted}>Aucun produit. Ajoutez le premier produit ci-dessus.</Text> : null}
              </View>
            ) : null}

            {!loading && tab === "warehouses" ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Nouvel entrepôt</Text>
                <Field value={warehouseName} onChangeText={setWarehouseName} placeholder="Nom de l'entrepôt" />
                <Field value={warehouseCode} onChangeText={setWarehouseCode} placeholder="Code unique" />
                <ActionButton label={editingWarehouseId ? "Enregistrer les modifications" : "Créer l'entrepôt"} onPress={onCreateWarehouse} disabled={working} />
                {editingWarehouseId ? <ActionButton label="Annuler la modification" secondary onPress={() => { setEditingWarehouseId(""); setWarehouseName(""); setWarehouseCode(""); }} /> : null}
                <Text style={styles.sectionTitle}>Entrepôts ({warehouses.length})</Text>
                {warehouses.map((item) => (
                  <Item key={item.id} title={item.name} detail={`${item.code} · ${item.warehouse_type}`}
                    onPress={() => { setWarehouseName(item.name); setWarehouseCode(item.code); setEditingWarehouseId(item.id); }} />
                ))}
              </View>
            ) : null}

            {!loading && tab === "inventory" ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>État du stock</Text>
                {inventory.map((item) => (
                  <Item key={item.id} title={item.product_name}
                    detail={`${item.warehouse_name} · disponible ${item.available_quantity} / total ${item.quantity}`} />
                ))}
                {inventory.length === 0 ? <Text style={styles.muted}>Aucun stock. Validez une entrée pour initialiser un stock.</Text> : null}
              </View>
            ) : null}

            {!loading && tab === "movements" ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Nouveau mouvement</Text>
                <View style={styles.choiceRow}>
                  {(["in", "out", "transfer", "adjustment"] as const).map((type) => (
                    <Pressable key={type} onPress={() => setMovementType(type)}
                      style={[styles.choice, movementType === type && styles.choiceActive]}>
                      <Text style={[styles.choiceText, movementType === type && styles.choiceTextActive]}>
                        {type === "in" ? "Entrée" : type === "out" ? "Sortie" : type === "transfer" ? "Transfert" : "Ajustement"}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                <Text style={styles.label}>PRODUIT : {products.find((p) => p.id === selectedProduct)?.name ?? "Non sélectionné"}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {products.map((p) => <Pressable key={p.id} onPress={() => setSelectedProduct(p.id)} style={[styles.choice, selectedProduct === p.id && styles.choiceActive]}><Text style={[styles.choiceText, selectedProduct === p.id && styles.choiceTextActive]}>{p.name}</Text></Pressable>)}
                </ScrollView>
                <Text style={styles.label}>ENTREPÔT SOURCE</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {warehouses.map((w) => <Pressable key={w.id} onPress={() => setSourceWarehouse(w.id)} style={[styles.choice, sourceWarehouse === w.id && styles.choiceActive]}><Text style={[styles.choiceText, sourceWarehouse === w.id && styles.choiceTextActive]}>{w.name}</Text></Pressable>)}
                </ScrollView>
                <Text style={styles.label}>ENTREPÔT DESTINATION / AJUSTEMENT</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {warehouses.map((w) => <Pressable key={w.id} onPress={() => setDestinationWarehouse(w.id)} style={[styles.choice, destinationWarehouse === w.id && styles.choiceActive]}><Text style={[styles.choiceText, destinationWarehouse === w.id && styles.choiceTextActive]}>{w.name}</Text></Pressable>)}
                </ScrollView>
                <Field value={quantity} onChangeText={setQuantity} placeholder="Quantité" keyboardType="decimal-pad" />
                <Field value={reference} onChangeText={setReference} placeholder="Référence (facultatif)" />
                <ActionButton label="Créer et valider le mouvement" onPress={onCreateMovement} disabled={working || products.length === 0 || warehouses.length === 0} />
                <Text style={styles.sectionTitle}>Historique ({movements.length})</Text>
                {movements.map((item) => <Item key={item.id} title={`${item.movement_type.toUpperCase()} · ${item.quantity}`} detail={`${item.reference || "Sans référence"} · ${item.status}`} />)}
              </View>
            ) : null}

            {!loading && tab === "members" ? (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Inviter un membre</Text>
                <Text style={styles.muted}>Utilisez l'identifiant UUID du compte existant. L'envoi d'invitation par e-mail sera ajouté avec le service de notification.</Text>
                <Field value={inviteUserId} onChangeText={setInviteUserId} placeholder="UUID du compte utilisateur" />
                <Text style={styles.label}>RÔLE À ATTRIBUER</Text>
                <View style={styles.choiceRow}>
                  {roles.map((role) => <Pressable key={role.id} onPress={() => setSelectedRoleId(role.id)} style={[styles.choice, selectedRoleId === role.id && styles.choiceActive]}><Text style={[styles.choiceText, selectedRoleId === role.id && styles.choiceTextActive]}>{role.name}</Text></Pressable>)}
                </View>
                <ActionButton label="Créer l'invitation" onPress={onInviteMember} disabled={working} />
                <Text style={styles.sectionTitle}>Membres ({members.length})</Text>
                {members.map((member) => (
                  <View key={member.id} style={{ gap: 7 }}>
                    <Item title={member.user_id} detail={`${member.status} · ${member.roles.map((r) => r.name).join(", ") || "Sans rôle"}`} />
                    {member.user_id !== user.id ? <View style={styles.choiceRow}>
                      {roles.map((role) => <Pressable key={role.id} style={styles.choice} onPress={() => void run(async () => { await stockApi("/members/" + member.id + "/", { method: "PATCH", body: { role_id: role.id } }); await loadMembers(); }, "Rôle du membre mis à jour.")}><Text style={styles.choiceText}>Attribuer {role.name}</Text></Pressable>)}
                      <Pressable style={styles.choice} onPress={() => void run(async () => { await stockApi("/members/" + member.id + "/", { method: "PATCH", body: { status: member.status === "suspended" ? "active" : "suspended" } }); await loadMembers(); }, "Statut du membre mis à jour.")}><Text style={styles.choiceText}>{member.status === "suspended" ? "Réactiver" : "Suspendre"}</Text></Pressable>
                    </View> : null}
                  </View>
                ))}
                {members.length === 0 ? <Text style={styles.muted}>Aucun membre ou accès administrateur requis.</Text> : null}
              </View>
            ) : null}
          </>
        ) : null}

        <View style={styles.footer}>
          <ActionButton label="Mon compte" secondary onPress={() => router.push("/account")} />
          <ActionButton label="Se déconnecter" secondary onPress={() => void logout()} />
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { gap: 18, paddingBottom: 30 },
  header: { backgroundColor: "#14532d", borderRadius: 23, padding: 21, gap: 10 },
  back: { color: "#bbf7d0", fontWeight: "700" },
  brand: { color: "#86efac", fontSize: 11, fontWeight: "800", letterSpacing: 2 },
  heading: { color: "#fff", fontSize: 24, fontWeight: "900" },
  subtitle: { color: "#d1fae5", fontSize: 13 },
  panel: { backgroundColor: "#fff", borderRadius: 20, borderWidth: 1, borderColor: "#e5eee7", padding: 17, gap: 12 },
  label: { color: "#64748b", fontSize: 10, fontWeight: "800", letterSpacing: 1 },
  orgList: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  orgChip: { borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 8 },
  orgChipActive: { backgroundColor: "#15803d", borderColor: "#15803d" },
  orgChipText: { color: "#334155", fontSize: 12, fontWeight: "700" },
  orgChipTextActive: { color: "#fff" },
  tabs: { gap: 8, paddingVertical: 2 },
  tab: { borderRadius: 18, paddingHorizontal: 13, paddingVertical: 10, backgroundColor: "#f1f5f9" },
  tabActive: { backgroundColor: "#15803d" },
  tabText: { color: "#334155", fontWeight: "700", fontSize: 12 },
  tabTextActive: { color: "#fff" },
  section: { backgroundColor: "#fff", borderRadius: 20, borderWidth: 1, borderColor: "#e5eee7", padding: 17, gap: 13 },
  sectionTitle: { color: "#0f172a", fontSize: 17, fontWeight: "900", marginTop: 4 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  stat: { flexGrow: 1, flexBasis: "46%", backgroundColor: "#ebfaea", borderRadius: 14, padding: 13, alignItems: "flex-start", gap: 4 },
  statValue: { color: "#14532d", fontSize: 25, fontWeight: "900" },
  statAlert: { backgroundColor: "#fff7ed" },
  statAlertValue: { color: "#c2410c" },
  statLabel: { color: "#64748b", fontSize: 10, fontWeight: "700" },
  warningCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: "#fffbeb", borderRadius: 12, padding: 14 },
  warningValue: { color: "#b45309", fontSize: 25, fontWeight: "900" },
  item: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: "#f1f5f9" },
  itemTitle: { color: "#0f172a", fontSize: 13, fontWeight: "800" },
  itemDetail: { color: "#64748b", fontSize: 11, marginTop: 4 },
  itemArrow: { color: "#166534", fontSize: 24 },
  input: { borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 11, paddingHorizontal: 12, paddingVertical: 11, color: "#0f172a", backgroundColor: "#fff" },
  button: { backgroundColor: "#166534", borderRadius: 13, padding: 14, alignItems: "center" },
  secondaryButton: { backgroundColor: "#e2e8f0" },
  buttonText: { color: "#fff", fontSize: 13, fontWeight: "800" },
  secondaryButtonText: { color: "#1e293b" },
  disabled: { opacity: 0.5 },
  muted: { color: "#64748b", fontSize: 12, lineHeight: 18 },
  error: { color: "#b91c1c", backgroundColor: "#fef2f2", borderRadius: 10, padding: 12, fontSize: 12 },
  choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  choice: { borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 18, paddingHorizontal: 10, paddingVertical: 8, marginRight: 7 },
  choiceActive: { backgroundColor: "#dcfce7", borderColor: "#16a34a" },
  choiceText: { color: "#334155", fontSize: 11, fontWeight: "700" },
  choiceTextActive: { color: "#14532d" },
  invitationCard: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: "#f0fdf4", borderRadius: 12, padding: 12 },
  acceptButton: { backgroundColor: "#166534", borderRadius: 9, paddingHorizontal: 12, paddingVertical: 9 },
  acceptText: { color: "#fff", fontSize: 11, fontWeight: "800" },
  footer: { gap: 9 },
});
