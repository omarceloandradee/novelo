import { buildReportDashboardViewModel } from "@/lib/reports/dashboard";
import type {
  ConsolidatedPublishedMetric,
  ConsolidatedPublishedReportV1,
  ConsolidatedPublishedReportV2,
} from "@/types/consolidated-report";
import type {
  ReportDashboardData,
  ReportDashboardSource,
} from "@/types/report-dashboard";

function presentationKey(periodStart: string, key: string) {
  return `published-${periodStart}-${key}`;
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
      metrics: platform.metrics.map((metric) => ({
        key: presentationKey(
          report.periodStart,
          `${platform.key}-${metric.key}`,
        ),
        name: metric.name,
        slug: metric.slug,
        valueType: metric.valueType,
        performanceDirection: metric.performanceDirection,
        comparisonMode: metric.comparisonMode,
        decimalPlaces: metric.decimalPlaces,
        sortOrder: metric.sortOrder,
        currentValue: metric.currentValue,
        previousValue: metric.previousValue,
      })),
    })),
    leadSources: report.leadSources.map((leadSource) => {
      const metrics = (leadSource as { metrics?: ConsolidatedPublishedMetric[] }).metrics;
      if (metrics && Array.isArray(metrics) && metrics.length > 0) {
        return {
          key: presentationKey(report.periodStart, leadSource.key),
          name: leadSource.name,
          slug: leadSource.slug,
          sortOrder: leadSource.sortOrder,
          metrics: metrics.map((m) => ({
            key: presentationKey(
              report.periodStart,
              `${leadSource.key}-${m.key}`,
            ),
            name: m.name,
            slug: m.slug,
            valueType: m.valueType,
            performanceDirection: m.performanceDirection,
            comparisonMode: m.comparisonMode,
            decimalPlaces: m.decimalPlaces,
            sortOrder: m.sortOrder,
            currentValue: m.currentValue,
            previousValue: m.previousValue,
          })),
        };
      }

      const flat = leadSource as {
        valueType?: ConsolidatedPublishedMetric["valueType"];
        performanceDirection?: ConsolidatedPublishedMetric["performanceDirection"];
        comparisonMode?: ConsolidatedPublishedMetric["comparisonMode"];
        decimalPlaces?: number;
        currentValue?: number | null;
        previousValue?: number | null;
      };

      return {
        key: presentationKey(report.periodStart, leadSource.key),
        name: leadSource.name,
        slug: leadSource.slug,
        sortOrder: leadSource.sortOrder,
        valueType: flat.valueType ?? "integer",
        performanceDirection: flat.performanceDirection ?? "higher_is_better",
        comparisonMode: flat.comparisonMode ?? "percentage",
        decimalPlaces: flat.decimalPlaces ?? 0,
        currentValue: flat.currentValue ?? null,
        previousValue: flat.previousValue ?? null,
      };
    }),
  };
}

export function buildConsolidatedPublishedDashboardData(
  report: ConsolidatedPublishedReportV1,
  logoUrl: string | null,
): ReportDashboardData {
  return buildReportDashboardViewModel(
    createConsolidatedPublishedDashboardSource(report),
    logoUrl,
  );
}
