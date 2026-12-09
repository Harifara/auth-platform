import AsyncStorage from "@react-native-async-storage/async-storage";
import { api } from "./api";

const STOCK_ROOT_URL = (process.env.EXPO_PUBLIC_STOCK_API_URL ?? "http://10.0.2.2:8001").replace(/\/$/, "");
const STOCK_API_URL = STOCK_ROOT_URL + "/api/v1";
const ACTIVE_ORGANIZATION_KEY = "stock.active_organization";

export type Organization = { id: string; name: string; slug: string; email?: string; phone?: string; address?: string };
export type OrganizationInvitation = { id: string; organization_id: string; organization_name: string; status: "invited"; roles: { id: string; name: string }[] };

export async function getActiveOrganizationId(): Promise<string | null> { return AsyncStorage.getItem(ACTIVE_ORGANIZATION_KEY); }
export async function setActiveOrganizationId(id: string): Promise<void> { await AsyncStorage.setItem(ACTIVE_ORGANIZATION_KEY, id); }

export async function listOrganizations(): Promise<Organization[]> {
  const response = await api<Organization[] | { results?: Organization[] }>("/api/organizations/", { baseUrl: STOCK_ROOT_URL });
  return Array.isArray(response) ? response : response.results ?? [];
}
export async function listInvitations(): Promise<OrganizationInvitation[]> {
  const response = await api<{ results?: OrganizationInvitation[] }>("/api/organizations/invitations/", { baseUrl: STOCK_ROOT_URL });
  return response.results ?? [];
}
export async function acceptInvitation(id: string): Promise<OrganizationInvitation> {
  return api<OrganizationInvitation>("/api/organizations/invitations/" + id + "/accept/", { method: "POST", body: {}, baseUrl: STOCK_ROOT_URL });
}
export async function createOrganization(payload: { name: string; slug?: string }): Promise<Organization> {
  return api<Organization>("/api/organizations/", { method: "POST", body: payload, baseUrl: STOCK_ROOT_URL });
}
export async function stockApi<T = any>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const organizationId = await getActiveOrganizationId();
  return api<T>(path, { ...options, baseUrl: STOCK_API_URL, headers: organizationId ? { "X-Organization-ID": organizationId } : {} });
}
