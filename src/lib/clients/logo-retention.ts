import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";

export async function removeClientLogoIfNoSnapshotReferences(
  supabase: SupabaseClient<Database>,
  path: string | null,
  remove: (path: string) => Promise<void>,
) {
  if (!path) return false;

  const { count: clientCount, error: clientError } = await supabase
    .from("clients")
    .select("id", { count: "exact", head: true })
    .eq("logo_url", path);

  if (clientError) throw new Error(clientError.message);
  if ((clientCount ?? 0) > 0) return false;

  const { count: monthlySnapshotCount, error: monthlySnapshotError } = await supabase
    .from("reports")
    .select("id", { count: "exact", head: true })
    .eq("client_logo_url_snapshot", path);

  if (monthlySnapshotError) throw new Error(monthlySnapshotError.message);
  if ((monthlySnapshotCount ?? 0) > 0) return false;

  const { count: consolidatedSnapshotCount, error: consolidatedSnapshotError } =
    await supabase
      .from("consolidated_reports")
      .select("id", { count: "exact", head: true })
      .eq("client_logo_url_snapshot", path);

  if (consolidatedSnapshotError) {
    throw new Error(consolidatedSnapshotError.message);
  }
  if ((consolidatedSnapshotCount ?? 0) > 0) return false;

  await remove(path);
  return true;
}
