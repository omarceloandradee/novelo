import { buildReportDashboardViewModel } from "@/lib/reports/dashboard";
import type {
  ConsolidatedPublishedMetric,
  ConsolidatedPublishedReportV1,
  ConsolidatedPublishedReportV2,
} from "@/types/consolidated-report";
import type {
  ReportDashboardData,
  ReportDashboardSource,
  ReportDashboardSourceMetric,
} from "@/types/report-dashboard";

function presentationKey(periodStart: string, key: string) {
  return `published-${periodStart}-${key}`;
}

function mapPublishedMetric(
  periodStart: string,
  parentKey: string,
  metric: ConsolidatedPublishedMetric,
): ReportDashboardSourceMetric {
  return {
    key: presentationKey(periodStart, `${parentKey}-${metric.key}`),
    name: metric.name,
    slug: metric.slug,
    valueType: metric.valueType,
    performanceDirection: metric.performanceDirection,
    comparisonMode: metric.comparisonMode,
    decimalPlaces: metric.decimalPlaces,
    sortOrder: metric.sortOrder,
    currentValue: metric.currentValue,
    previousValue: metric.previousValue,
  };
}

/**
 * Converts a frozen public month into the existing dashboard source model.
 * All identifiers below are deterministic presentation keys, never database IDs.
 */
export function createConsolidatedPublishedDashboardSource(
  report: ConsolidatedPublishedReportV1 | ConsolidatedPublishedReportV2,
): ReportDashboardSource {
  return {
    report: {
      id: presentationKey(report.periodStart, "report"),
      status: "published",
      periodStart: report.periodStart,
      previousPeriodStart: report.previousPeriodStart,
      previousReportExists: report.previousReportExists,
    },
    client: report.client,
    platforms: report.platforms.map((platform) => ({
      key: presentationKey(report.periodStart, platform.key),
      name: platform.name,
      slug: platform.slug,
      category: platform.category,
      sortOrder: platform.sortOrder,
      metrics: platform.metrics.map((metric) =>
        mapPublishedMetric(report.periodStart, platform.key, metric),
      ),
    })),
    leadSources: report.leadSources.map((leadSource) => {
      if ("metrics" in leadSource) {
        return {
          key: presentationKey(report.periodStart, leadSource.key),
          name: leadSource.name,
          slug: leadSource.slug,
          sortOrder: leadSource.sortOrder,
          metrics: leadSource.metrics.map((metric) =>
            mapPublishedMetric(report.periodStart, leadSource.key, metric),
          ),
        };
      }

      return {
        key: presentationKey(report.periodStart, leadSource.key),
        name: leadSource.name,
        slug: leadSource.slug,
        sortOrder: leadSource.sortOrder,
        valueType: leadSource.valueType ?? "integer",
        performanceDirection:
          leadSource.performanceDirection ?? "higher_is_better",
        comparisonMode: leadSource.comparisonMode ?? "percentage",
        decimalPlaces: leadSource.decimalPlaces ?? 0,
        currentValue: leadSource.currentValue,
        previousValue: leadSource.previousValue,
      };
    }),
  };
}

export function buildConsolidatedPublishedDashboardData(
  report: ConsolidatedPublishedReportV1 | ConsolidatedPublishedReportV2,
  logoUrl: string | null,
): ReportDashboardData {
  return buildReportDashboardViewModel(
    createConsolidatedPublishedDashboardSource(report),
    logoUrl,
  );
}
