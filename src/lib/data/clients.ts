import "server-only";

import { mapClientListItems } from "@/lib/clients/list";
import { requireAuthenticatedClient } from "@/lib/supabase/auth";
import { fetchAllRows } from "@/lib/data/pagination";
import type {
  Client,
  ClientDetails,
  ClientListItem,
  Platform,
} from "@/types/client";
import type { ClientMetricGroup } from "@/types/metric";

export async function getClients(): Promise<ClientListItem[]> {
  const supabase = await requireAuthenticatedClient();
  const data = await fetchAllRows((from, to) =>
    supabase
      .from("clients")
      .select("id, name, logo_url, website, is_active, client_platforms(count)", {
        count: "exact",
      })
      .order("name")
      .order("id")
      .range(from, to),
  );

  return mapClientListItems(data ?? []);
}

export async function getClientDeletionAdminState() {
  const supabase = await requireAuthenticatedClient();
  const { data: access, error: accessError } = await supabase
    .from("user_access")
    .select("role, is_active")
    .maybeSingle();

  const canDeleteClients =
    !accessError && access?.is_active === true && access.role === "admin";
  if (!canDeleteClients) {
    return {
      canDeleteClients: false,
      pendingLogoCleanupJobs: [],
      pendingLogoCleanupLookupFailed: false,
    };
  }

  const { data: pendingLogoCleanupJobs, error: cleanupError } = await supabase.rpc(
    "get_pending_client_logo_cleanup_jobs",
  );

  return {
    canDeleteClients,
    pendingLogoCleanupJobs: pendingLogoCleanupJobs ?? [],
    pendingLogoCleanupLookupFailed: Boolean(cleanupError),
  };
}

export async function getPlatforms(): Promise<Platform[]> {
  const supabase = await requireAuthenticatedClient();
  const { data, error } = await supabase
    .from("platforms")
    .select("*")
    .eq("is_active", true)
    .order("sort_order")
    .order("name");

  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getClient(id: string): Promise<ClientDetails | null> {
  const supabase = await requireAuthenticatedClient();
  const [clientResult, platformResult, leadSourceResult] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle(),
    supabase
      .from("client_platforms")
      .select("platforms(*)")
      .eq("client_id", id)
      .eq("is_active", true),
    supabase
      .from("client_lead_sources")
      .select("*, client_lead_source_metrics(*)")
      .eq("client_id", id)
      .order("sort_order")
      .order("name"),
  ]);

  if (clientResult.error) throw new Error(clientResult.error.message);
  if (!clientResult.data) return null;
  if (platformResult.error) throw new Error(platformResult.error.message);
  if (leadSourceResult.error) throw new Error(leadSourceResult.error.message);

  const platforms = (platformResult.data ?? [])
    .map((row) => row.platforms)
    .filter((platform): platform is Platform => Boolean(platform))
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));

  const lead_sources = (leadSourceResult.data ?? []).map((source) => ({
    ...source,
    metrics: (source.client_lead_source_metrics ?? []).toSorted(
      (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name),
    ),
  }));

  return {
    ...(clientResult.data as Client),
    platforms,
    lead_sources,
  };
}

export async function getClientMetricGroups(
  clientId: string,
): Promise<ClientMetricGroup[]> {
  const supabase = await requireAuthenticatedClient();
  const { data, error } = await supabase
    .from("client_platforms")
    .select("id, platforms(*), client_metrics(*)")
    .eq("client_id", clientId)
    .eq("is_active", true);

  if (error) throw new Error(error.message);

  return (data ?? [])
    .filter((row) => Boolean(row.platforms))
    .map((row) => ({
      clientPlatformId: row.id,
      platform: row.platforms!,
      metrics: (row.client_metrics ?? []).toSorted(
        (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name),
      ),
    }))
    .toSorted(
      (a, b) =>
        a.platform.sort_order - b.platform.sort_order ||
        a.platform.name.localeCompare(b.platform.name),
    );
}

export async function getActiveClientOptions() {
  const supabase = await requireAuthenticatedClient();
  const { data, error } = await supabase
    .from("clients")
    .select("id, name")
    .eq("is_active", true)
    .order("name");

  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getAllClientOptions() {
  const supabase = await requireAuthenticatedClient();
  return fetchAllRows((from, to) =>
    supabase
      .from("clients")
      .select("id, name", { count: "exact" })
      .order("name")
      .order("id")
      .range(from, to),
  );
}
