import "server-only";

import { loadPublicConsolidatedPublishedPayload } from "@/lib/consolidated-reports/public-payload";
import { createPublicClient } from "@/lib/supabase/public";
import type { ConsolidatedPublishedPayload } from "@/types/consolidated-report";

/**
 * Reads only the immutable public snapshot through the anon-safe RPC.
 * No administrative table is queried after this point.
 */
export async function getPublicConsolidatedPublishedPayload(
  token: string,
): Promise<ConsolidatedPublishedPayload | null> {
  return loadPublicConsolidatedPublishedPayload(token, async (publicToken) => {
    const supabase = createPublicClient();
    const { data, error } = await supabase.rpc(
      "get_public_consolidated_report_payload",
      { p_token: publicToken },
    );

    return { data, error };
  });
}
