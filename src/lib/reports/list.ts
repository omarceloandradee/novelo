import type { Report, ReportListItem, ReportPublicLink } from "@/types/report";
import { isPublicReportAvailable } from "./public-link";

type ReportListQueryRow = Pick<
  Report,
  | "id"
  | "client_id"
  | "client_name_snapshot"
  | "client_logo_url_snapshot"
  | "period_start"
  | "status"
  | "created_at"
> & {
  report_platforms:
    | {
        report_metrics: { value: number | null }[] | null;
      }[]
    | null;
  report_lead_sources: { value: number | null }[] | null;
  report_public_links: Pick<ReportPublicLink, "token" | "is_active" | "expires_at" | "revoked_at"> | null;
};

export function mapReportListItems(
  reports: readonly ReportListQueryRow[],
): ReportListItem[] {
  return reports.map((report) => {
    const platforms = report.report_platforms ?? [];
    const metrics = platforms.flatMap(
      (platform) => platform.report_metrics ?? [],
    );
    const leadSources = report.report_lead_sources ?? [];
    const link = report.report_public_links;

    return {
      id: report.id,
      client_id: report.client_id,
      client_name_snapshot: report.client_name_snapshot,
      client_logo_url_snapshot: report.client_logo_url_snapshot,
      period_start: report.period_start,
      status: report.status,
      created_at: report.created_at,
      client: { id: report.client_id, name: report.client_name_snapshot },
      platformCount: platforms.length,
      metricTotal: metrics.length,
      metricFilled: metrics.filter((metric) => metric.value !== null).length,
      leadSourceTotal: leadSources.length,
      leadSourceFilled: leadSources.filter((source) => source.value !== null)
        .length,
      publicToken:
        link && isPublicReportAvailable({
          status: report.status,
          isActive: link.is_active,
          expiresAt: link.expires_at,
          revokedAt: link.revoked_at,
        })
          ? link.token
          : null,
    };
  });
}
