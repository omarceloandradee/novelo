import "server-only";

import { requireAuthenticatedClient } from "@/lib/supabase/auth";
import { fetchAllRows } from "@/lib/data/pagination";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { buildReportDashboardData } from "@/lib/reports/dashboard";
import { getPreviousReportPeriod } from "@/lib/reports/format";
import { mapReportListItems } from "@/lib/reports/list";
import {
  matchPreviousLeadSourceValues,
  matchPreviousMetricValues,
} from "@/lib/reports/matching";
import type {
  ReportDetails,
  ReportEditorData,
  ReportFilters,
  ReportListItem,
} from "@/types/report";
import type { ReportDashboardData } from "@/types/report-dashboard";

export async function getReports(
  filters: ReportFilters = {},
): Promise<ReportListItem[]> {
  const supabase = await requireAuthenticatedClient();
  const data = await fetchAllRows((from, to) => {
    let query = supabase
      .from("reports")
      .select(
        "id, client_id, client_name_snapshot, client_logo_url_snapshot, period_start, status, created_at, report_platforms(report_metrics!report_metrics_parent_platform_fkey(value)), report_lead_sources(value), report_public_links(token, is_active, expires_at, revoked_at)",
        { count: "exact" },
      )
      .order("period_start", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id");

    if (filters.clientId) query = query.eq("client_id", filters.clientId);
    if (filters.status) query = query.eq("status", filters.status);
    if (filters.year) {
      query = query
        .gte("period_start", `${filters.year}-01-01`)
        .lte("period_start", `${filters.year}-12-31`);
    }

    return query.range(from, to);
  });

  return mapReportListItems(data ?? []);
}

export async function getReportYears() {
  const supabase = await requireAuthenticatedClient();
  const data = await fetchAllRows((from, to) =>
    supabase
      .from("reports")
      .select("id, period_start", { count: "exact" })
      .order("period_start", { ascending: false })
      .order("id")
      .range(from, to),
  );

  const currentYear = new Date().getFullYear();
  return [...new Set([currentYear, ...data.map((row) => Number(row.period_start.slice(0, 4)))])]
    .filter(Number.isInteger)
    .toSorted((a, b) => b - a);
}

export async function getReportDeletionAdminState(): Promise<boolean> {
  const supabase = await requireAuthenticatedClient();
  const { data: access, error } = await supabase
    .from("user_access")
    .select("role, is_active")
    .maybeSingle();

  return !error && access?.is_active === true && access.role === "admin";
}

export async function getReport(id: string): Promise<ReportDetails | null> {
  const supabase = await requireAuthenticatedClient();
  const { data, error } = await supabase
    .from("reports")
    .select(
      "*, report_platforms(*, report_metrics!report_metrics_parent_platform_fkey(*)), report_lead_sources(*, report_lead_source_metrics!report_lead_source_metrics_parent_source_fkey(*))",
    )
    .eq("id", id)
    .maybeSingle();

  if (error) throw new Error(error.message);
  if (!data) return null;

  return {
    id: data.id,
    client_id: data.client_id,
    client_name_snapshot: data.client_name_snapshot,
    client_logo_url_snapshot: data.client_logo_url_snapshot,
    client_primary_color_snapshot: data.client_primary_color_snapshot,
    client_website_snapshot: data.client_website_snapshot,
    allow_unpublished_previous_comparison:
      data.allow_unpublished_previous_comparison,
    period_start: data.period_start,
    status: data.status,
    created_at: data.created_at,
    updated_at: data.updated_at,
    client: {
      id: data.client_id,
      name: data.client_name_snapshot,
      logo_url: data.client_logo_url_snapshot,
      primary_color: data.client_primary_color_snapshot,
    },
    platforms: (data.report_platforms ?? [])
      .map((platform) => ({
        ...platform,
        metrics: (platform.report_metrics ?? []).toSorted(
          (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name),
        ),
      }))
      .toSorted(
        (a, b) => a.sort_order - b.sort_order || a.platform_name.localeCompare(b.platform_name),
      ),
    leadSources: (data.report_lead_sources ?? [])
      .map((source) => ({
        ...source,
        metrics: (source.report_lead_source_metrics ?? []).toSorted(
          (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name),
        ),
      }))
      .toSorted(
        (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name),
      ),
  };
}

export async function getReportEditorData(
  id: string,
  options: { forPublishedOutput?: boolean } = {},
): Promise<ReportEditorData | null> {
  const report = await getReport(id);
  if (!report) return null;

  const previousPeriodStart = getPreviousReportPeriod(report.period_start);
  const supabase = await requireAuthenticatedClient();
  let previousReportQuery = supabase
    .from("reports")
    .select(
      "id, report_platforms(platform_slug, report_metrics!report_metrics_parent_platform_fkey(id, client_metric_id, slug, value)), report_lead_sources(slug, client_lead_source_id, report_lead_source_metrics!report_lead_source_metrics_parent_source_fkey(id, client_lead_source_metric_id, slug, value))",
    )
    .eq("client_id", report.client_id)
    .eq("period_start", previousPeriodStart);

  if (options.forPublishedOutput) {
    previousReportQuery = report.allow_unpublished_previous_comparison
      ? previousReportQuery.in("status", ["published", "complete"])
      : previousReportQuery.eq("status", "published");
  }

  const { data: previousReport, error } = await previousReportQuery.maybeSingle();

  if (error) throw new Error(error.message);

  const previousPlatforms = (previousReport?.report_platforms ?? []).map(
    (platform) => ({
      platform_slug: platform.platform_slug,
      metrics: platform.report_metrics ?? [],
    }),
  );
  const previousLeadSources = (previousReport?.report_lead_sources ?? []).map(
    (source) => ({
      slug: source.slug,
      client_lead_source_id: source.client_lead_source_id,
      metrics: source.report_lead_source_metrics ?? [],
    }),
  );

  return {
    report,
    previousPeriodStart,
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
}

export async function getReportDashboardData(
  id: string,
): Promise<ReportDashboardData | null> {
  const editorData = await getReportEditorData(id, { forPublishedOutput: true });
  if (!editorData) return null;

  return buildReportDashboardData(
    editorData,
    getClientLogoUrl(editorData.report.client_logo_url_snapshot),
  );
}

export async function getReportDashboardDataWithPublicationSettings(id: string) {
  const editorData = await getReportEditorData(id, { forPublishedOutput: true });
  if (!editorData) return null;

  return {
    dashboardData: buildReportDashboardData(
      editorData,
      getClientLogoUrl(editorData.report.client_logo_url_snapshot),
    ),
    allowUnpublishedPreviousComparison:
      editorData.report.allow_unpublished_previous_comparison,
  };
}

export async function getReportPublicLink(reportId: string) {
  const supabase = await requireAuthenticatedClient();
  const { data, error } = await supabase
    .from("report_public_links")
    .select("token, is_active, expires_at, revoked_at")
    .eq("report_id", reportId)
    .maybeSingle();

  if (error) throw new Error(error.message);
  return data;
}
