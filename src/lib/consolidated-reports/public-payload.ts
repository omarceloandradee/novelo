import { PUBLIC_REPORT_TOKEN_PATTERN } from "@/lib/reports/public-link";
import { parseConsolidatedPublishedPayload } from "@/lib/validations/consolidated-published-payload";
import type { ConsolidatedPublishedPayload } from "@/types/consolidated-report";

type PublicPayloadRpcResult = {
  data: unknown;
  error: unknown;
};

/** Resolves the anonymous public RPC response without requiring an auth session. */
export async function loadPublicConsolidatedPublishedPayload(
  token: string,
  request: (token: string) => Promise<PublicPayloadRpcResult>,
): Promise<ConsolidatedPublishedPayload | null> {
  if (!PUBLIC_REPORT_TOKEN_PATTERN.test(token)) return null;

  const { data, error } = await request(token);
  if (error || !data) return null;

  return parseConsolidatedPublishedPayload(data);
}
