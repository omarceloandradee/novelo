import "server-only";

import { getClientLogoUrl } from "@/lib/clients/logo";
import {
  mapConsolidatedReportListItems,
  sortConsolidatedPeriods,
} from "@/lib/consolidated-reports/model";
import { buildReportDashboardData } from "@/lib/reports/dashboard";
import { getPreviousReportPeriod } from "@/lib/reports/format";
import {
  matchPreviousLeadSourceValues,
  matchPreviousMetricValues,
} from "@/lib/reports/matching";
import { requireAuthenticatedClient } from "@/lib/supabase/auth";
import { fetchAllRows } from "@/lib/data/pagination";
import type {
  AvailableConsolidatedReport,
  ConsolidatedReportPublicLink,
  ConsolidatedPreviewData,
  ConsolidatedReportDetails,
  ConsolidatedReportListItem,
  ConsolidatedReportPeriod,
} from "@/types/consolidated-report";
import type {
  ReportDetails,
  ReportLeadSource,
  ReportPlatformSnapshot,
} from "@/types/report";

type ReportPeriodRow = {
  id: string;
  period_start: string;
  status: ConsolidatedReportPeriod["status"];
  allow_unpublished_previous_comparison: boolean;
  client_name_snapshot: string;
  client_logo_url_snapshot: string | null;
  client_primary_color_snapshot: string | null;
  client_website_snapshot: string | null;
};

function mapPeriod(row: ReportPeriodRow): ConsolidatedReportPeriod {
  return {
    id: row.id,
    periodStart: row.period_start,
    status: row.status,
    allowUnpublishedPreviousComparison:
      row.allow_unpublished_previous_comparison,
    clientNameSnapshot: row.client_name_snapshot,
    clientLogoUrlSnapshot: row.client_logo_url_snapshot,
    clientPrimaryColorSnapshot: row.client_primary_color_snapshot,
    clientWebsiteSnapshot: row.client_website_snapshot,
  };
}

export async function listConsolidatedReports(): Promise<
  ConsolidatedReportListItem[]
> {
  const supabase = await requireAuthenticatedClient();
  const [reports, items] = await Promise.all([
    fetchAllRows((from, to) =>
      supabase
        .from("consolidated_reports")
        .select("id, client_id, title, status, client_name_snapshot, client_logo_url_snapshot, updated_at", {
          count: "exact",
        })
        .order("updated_at", { ascending: false })
        .order("id")
        .range(from, to),
    ),
    fetchAllRows((from, to) =>
      supabase
        .from("consolidated_report_items")
        .select("consolidated_report_id, report_id, reports(period_start)", {
          count: "exact",
        })
        .order("consolidated_report_id")
        .order("report_id")
        .range(from, to),
    ),
  ]);

  const periodsByConsolidatedReport = new Map<string, { periodStart: string }[]>();
  for (const item of items) {
    if (!item.reports) continue;
    const periods = periodsByConsolidatedReport.get(item.consolidated_report_id) ?? [];
    periods.push({ periodStart: item.reports.period_start });
    periodsByConsolidatedReport.set(item.consolidated_report_id, periods);
  }

  return mapConsolidatedReportListItems(
    reports.map((report) => ({
      id: report.id,
      clientId: report.client_id,
      title: report.title,
      status: report.status,
      clientName: report.client_name_snapshot,
      clientLogoPath: report.client_logo_url_snapshot,
      updatedAt: report.updated_at,
      periods: periodsByConsolidatedReport.get(report.id) ?? [],
    })),
  );
}

export async function getAvailablePublishedReports(
  clientId: string,
): Promise<AvailableConsolidatedReport[]> {
  const supabase = await requireAuthenticatedClient();
  const { data, error } = await supabase
    .from("reports")
    .select("id, period_start, status")
    .eq("client_id", clientId)
    .eq("status", "published")
    .order("period_start", { ascending: false });

  if (error) throw new Error(error.message);

  return (data ?? []).map((report) => ({
    id: report.id,
    periodStart: report.period_start,
    status: report.status,
  }));
}

export async function getConsolidatedReport(
  id: string,
): Promise<ConsolidatedReportDetails | null> {
  const supabase = await requireAuthenticatedClient();
  const [reportResult, itemsResult] = await Promise.all([
    supabase
      .from("consolidated_reports")
      .select("*")
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("consolidated_report_items")
      .select(
        "report_id, reports(id, period_start, status, allow_unpublished_previous_comparison, client_name_snapshot, client_logo_url_snapshot, client_primary_color_snapshot, client_website_snapshot)",
      )
      .eq("consolidated_report_id", id),
  ]);

  if (reportResult.error) throw new Error(reportResult.error.message);
  if (!reportResult.data) return null;
  if (itemsResult.error) throw new Error(itemsResult.error.message);

  const periods = sortConsolidatedPeriods(
    (itemsResult.data ?? [])
      .flatMap((item) => (item.reports ? [mapPeriod(item.reports)] : [])),
  );

  return { ...reportResult.data, periods };
}

export async function getConsolidatedReportPublicLink(
  consolidatedReportId: string,
): Promise<Pick<ConsolidatedReportPublicLink, "token" | "is_active" | "revoked_at" | "expires_at"> | null> {
  const supabase = await requireAuthenticatedClient();
  const { data, error } = await supabase
    .from("consolidated_report_public_links")
    .select("token, is_active, revoked_at, expires_at")
    .eq("consolidated_report_id", consolidatedReportId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data;
}

export async function getConsolidatedPreviewData(
  id: string,
): Promise<ConsolidatedPreviewData | null> {
  const consolidated = await getConsolidatedReport(id);
  if (!consolidated) return null;

  const reportIds = consolidated.periods.map((period) => period.id);
  if (!reportIds.length) return { consolidated, reports: [] };

  const supabase = await requireAuthenticatedClient();
  const previousPeriodStarts = [
    ...new Set(
      consolidated.periods.map((period) =>
        getPreviousReportPeriod(period.periodStart),
      ),
    ),
  ];

  const { data: previousReports, error: previousReportsError } = await supabase
    .from("reports")
    .select("id, period_start, status")
    .eq("client_id", consolidated.client_id)
    .in("period_start", previousPeriodStarts)
    .in("status", ["published", "complete"]);

  if (previousReportsError) throw new Error(previousReportsError.message);

  const previousReportIds = (previousReports ?? []).map((report) => report.id);
  const sourceReportIds = [...new Set([...reportIds, ...previousReportIds])];
  const [platformsResult, leadSourcesResult] = await Promise.all([
    supabase
      .from("report_platforms")
      .select(
        "id, report_id, client_id, client_platform_id, platform_id, platform_name, platform_slug, category, sort_order, created_at, report_metrics!report_metrics_parent_platform_fkey(id, report_platform_id, client_id, client_platform_id, client_metric_id, name, slug, value_type, performance_direction, comparison_mode, decimal_places, sort_order, value, created_at, updated_at)",
      )
      .in("report_id", sourceReportIds),
    supabase
      .from("report_lead_sources")
      .select("*, report_lead_source_metrics!report_lead_source_metrics_parent_source_fkey(*)")
      .in("report_id", sourceReportIds),
  ]);

  if (platformsResult.error) throw new Error(platformsResult.error.message);
  if (leadSourcesResult.error) throw new Error(leadSourcesResult.error.message);

  const platformsByReport = new Map<string, ReportPlatformSnapshot[]>();
  for (const platform of platformsResult.data ?? []) {
    const reportPlatforms = platformsByReport.get(platform.report_id) ?? [];
    reportPlatforms.push({
      ...platform,
      metrics: (platform.report_metrics ?? []).toSorted(
        (left, right) =>
          left.sort_order - right.sort_order || left.name.localeCompare(right.name),
      ),
    });
    platformsByReport.set(platform.report_id, reportPlatforms);
  }

  const leadSourcesByReport = new Map<string, ReportLeadSource[]>();
  for (const leadSource of leadSourcesResult.data ?? []) {
    const reportLeadSources = leadSourcesByReport.get(leadSource.report_id) ?? [];
    reportLeadSources.push({
      ...leadSource,
      metrics: (leadSource.report_lead_source_metrics ?? []).toSorted(
        (left, right) =>
          left.sort_order - right.sort_order || left.name.localeCompare(right.name),
      ),
    });
    leadSourcesByReport.set(leadSource.report_id, reportLeadSources);
  }

  const previousReportsByPeriod = new Map(
    (previousReports ?? []).map((report) => [report.period_start, report]),
  );

  return {
    consolidated,
    reports: consolidated.periods.map((period) => {
      const previousCandidate = previousReportsByPeriod.get(
        getPreviousReportPeriod(period.periodStart),
      );
      const previousReport =
        previousCandidate &&
        (previousCandidate.status === "published" ||
          period.allowUnpublishedPreviousComparison)
          ? previousCandidate
          : null;
      const report: ReportDetails = {
        id: period.id,
        client_id: consolidated.client_id,
        client_name_snapshot: period.clientNameSnapshot,
        client_logo_url_snapshot: period.clientLogoUrlSnapshot,
        client_primary_color_snapshot: period.clientPrimaryColorSnapshot,
        client_website_snapshot: period.clientWebsiteSnapshot,
        allow_unpublished_previous_comparison:
          period.allowUnpublishedPreviousComparison,
        period_start: period.periodStart,
        status: period.status,
        created_at: consolidated.created_at,
        updated_at: consolidated.updated_at,
        client: {
          id: consolidated.client_id,
          name: period.clientNameSnapshot,
          logo_url: period.clientLogoUrlSnapshot,
          primary_color: period.clientPrimaryColorSnapshot,
        },
        platforms: (platformsByReport.get(period.id) ?? []).toSorted(
          (left, right) =>
            left.sort_order - right.sort_order ||
            left.platform_name.localeCompare(right.platform_name),
        ),
        leadSources: (leadSourcesByReport.get(period.id) ?? []).toSorted(
          (left, right) =>
            left.sort_order - right.sort_order || left.name.localeCompare(right.name),
        ),
      };
      const previousPlatforms = previousReport
        ? (platformsByReport.get(previousReport.id) ?? []).map((platform) => ({
            platform_slug: platform.platform_slug,
            metrics: platform.metrics,
          }))
        : [];
      const previousLeadSources = previousReport
        ? (leadSourcesByReport.get(previousReport.id) ?? [])
        : [];
      const editorData = {
        report,
        previousPeriodStart: getPreviousReportPeriod(period.periodStart),
        previousReportExists: Boolean(previousReport),
        previousMetricValues: matchPreviousMetricValues(
          report.platforms,
          previousPlatforms,
        ),
        previousLeadSourceValues: matchPreviousLeadSourceValues(
          report.leadSources,
          previousLeadSources,
        ),
      };

      return {
        period,
        dashboardData: buildReportDashboardData(
          editorData,
          getClientLogoUrl(period.clientLogoUrlSnapshot),
        ),
      };
    }),
  };
}
