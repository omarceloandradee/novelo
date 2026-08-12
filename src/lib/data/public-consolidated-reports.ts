import "server-only";

import { PUBLIC_REPORT_TOKEN_PATTERN } from "@/lib/reports/public-link";
import { createPublicClient } from "@/lib/supabase/public";
import { parseConsolidatedPublishedPayload } from "@/lib/validations/consolidated-published-payload";
import type { ConsolidatedPublishedPayloadV1 } from "@/types/consolidated-report";

/**
 * Reads only the immutable public snapshot through the anon-safe RPC.
 * No administrative table is queried after this point.
 */
export async function getPublicConsolidatedPublishedPayload(
  token: string,
): Promise<ConsolidatedPublishedPayloadV1 | null> {
  if (!PUBLIC_REPORT_TOKEN_PATTERN.test(token)) return null;

  const supabase = createPublicClient();
  const { data, error } = await supabase.rpc(
    "get_public_consolidated_report_payload",
    { p_token: token },
  );

  if (error || !data) return null;

  return parseConsolidatedPublishedPayload(data);
}
