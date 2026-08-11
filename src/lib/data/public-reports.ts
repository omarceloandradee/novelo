import "server-only";

import { getClientLogoUrl } from "@/lib/clients/logo";
import { buildReportDashboardViewModel } from "@/lib/reports/dashboard";
import { PUBLIC_REPORT_TOKEN_PATTERN } from "@/lib/reports/public-link";
import { createPublicClient } from "@/lib/supabase/public";
import { parsePublicReportPayload } from "@/lib/validations/public-report";
import type { ReportDashboardData } from "@/types/report-dashboard";

export async function getPublicReportDashboardData(
  token: string,
): Promise<ReportDashboardData | null> {
  if (!PUBLIC_REPORT_TOKEN_PATTERN.test(token)) return null;

  const supabase = createPublicClient();
  const { data, error } = await supabase.rpc("get_public_report_payload", {
    p_token: token,
  });

  if (error || !data) return null;

  const source = parsePublicReportPayload(data);
  if (!source) return null;

  return buildReportDashboardViewModel(
    source,
    getClientLogoUrl(source.client.logoPath),
  );
}
