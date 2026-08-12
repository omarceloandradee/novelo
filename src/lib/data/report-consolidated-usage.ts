import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { Database } from "@/types/database";
import type { ReportConsolidatedUsage } from "@/lib/reports/delete-guard";

export async function getReportConsolidatedUsages(
  supabase: SupabaseClient<Database>,
  reportId: string,
): Promise<ReportConsolidatedUsage[]> {
  const { data, error } = await supabase
    .from("consolidated_report_items")
    .select("consolidated_report_id, consolidated_reports(title, status)")
    .eq("report_id", reportId);

  if (error) throw new Error(error.message);

  return (data ?? []).flatMap((row) => {
    const consolidated = row.consolidated_reports;
    if (!consolidated || Array.isArray(consolidated)) return [];

    if (consolidated.status !== "draft" && consolidated.status !== "published") {
      return [];
    }

    return [
      {
        consolidatedReportId: row.consolidated_report_id,
        title: consolidated.title,
        status: consolidated.status,
      },
    ];
  });
}
