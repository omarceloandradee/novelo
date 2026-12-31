import { calculateComparison } from "@/lib/reports/comparison";
import { formatReportPeriod } from "@/lib/reports/format";
import { summarizeLeadCountRows } from "@/lib/reports/visualizations";
import type { ReportEditorData } from "@/types/report";
import type {
  ReportDashboardChartGroup,
  ReportDashboardData,
  ReportDashboardLeadSource,
  ReportDashboardLeadSourceGroup,
  ReportDashboardLeadSourceMetric,
  ReportDashboardMetric,
  ReportDashboardSource,
} from "@/types/report-dashboard";

const MAX_PLATFORM_CHARTS = 6;
const validAccentColor = /^#[0-9a-f]{6}$/i;

export function normalizeReportAccent(value: string | null) {
  return value && validAccentColor.test(value) ? value.toUpperCase() : null;
}

export function calculateLeadShare(value: number | null, total: number) {
  return value !== null && total > 0 ? (value / total) * 100 : null;
}

export function prepareMetricChartGroups(
  metrics: ReportDashboardMetric[],
  limit = MAX_PLATFORM_CHARTS,
): ReportDashboardChartGroup[] {
  const compatibleGroups = new Map<
    ReportDashboardMetric["valueType"],
    ReportDashboardMetric[]
  >();

  for (const metric of metrics) {
    if (metric.currentValue === null || metric.previousValue === null) continue;
    const group = compatibleGroups.get(metric.valueType) ?? [];
    group.push(metric);
    compatibleGroups.set(metric.valueType, group);
  }

  let availableSlots = limit;
  const groups: ReportDashboardChartGroup[] = [];
  for (const [valueType, groupMetrics] of compatibleGroups) {
    if (groupMetrics.length < 2 || availableSlots === 0) continue;
    const selectedMetrics = groupMetrics.slice(0, availableSlots);
    groups.push({ valueType, metrics: selectedMetrics });
    availableSlots -= selectedMetrics.length;
  }

  return groups;
}

export function createReportDashboardSource(
  editorData: ReportEditorData,
): ReportDashboardSource {
  const { report } = editorData;

  return {
    report: {
      id: report.id,
      status: report.status,
      periodStart: report.period_start,
      previousPeriodStart: editorData.previousPeriodStart,
      previousReportExists: editorData.previousReportExists,
    },
    client: {
      name: report.client_name_snapshot,
      logoPath: report.client_logo_url_snapshot,
      primaryColor: report.client_primary_color_snapshot,
      website: report.client_website_snapshot,
    },
    platforms: report.platforms.map((platform) => ({
      key: platform.id,
      name: platform.platform_name,
      slug: platform.platform_slug,
      category: platform.category,
      sortOrder: platform.sort_order,
      metrics: platform.metrics.map((metric) => ({
        key: metric.id,
        name: metric.name,
        slug: metric.slug,
        valueType: metric.value_type,
        performanceDirection: metric.performance_direction,
        comparisonMode: metric.comparison_mode,
        decimalPlaces: metric.decimal_places,
        sortOrder: metric.sort_order,
        currentValue: metric.value,
        previousValue: editorData.previousMetricValues[metric.id] ?? null,
      })),
    })),
    leadSources: report.leadSources.map((source) => {
      const metrics =
        source.metrics && source.metrics.length > 0
          ? source.metrics.map((metric) => ({
              key: metric.id,
              name: metric.name,
              slug: metric.slug,
              valueType: metric.value_type ?? "integer",
              performanceDirection: metric.performance_direction ?? "higher_is_better",
              comparisonMode: metric.comparison_mode ?? "percentage",
              decimalPlaces: metric.decimal_places ?? 0,
              sortOrder: metric.sort_order,
              currentValue: metric.value,
              previousValue: editorData.previousLeadSourceValues[metric.id] ?? null,
            }))
          : [
              {
                key: source.id,
                name: "Leads",
                slug: "leads",
                valueType: source.value_type ?? "integer",
                performanceDirection: source.performance_direction ?? "higher_is_better",
                comparisonMode: source.comparison_mode ?? "percentage",
                decimalPlaces: source.decimal_places ?? 0,
                sortOrder: source.sort_order,
                currentValue: source.value,
                previousValue: editorData.previousLeadSourceValues[source.id] ?? null,
              },
            ];

      return {
        key: source.id,
        name: source.name,
        slug: source.slug,
        sortOrder: source.sort_order,
        metrics,
      };
    }),
  };
}

export function buildReportDashboardViewModel(
  source: ReportDashboardSource,
  logoUrl: string | null,
): ReportDashboardData {
  const platforms = source.platforms
    .toSorted((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map((platform) => {
      const metrics: ReportDashboardMetric[] = platform.metrics
        .toSorted((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
        .map((metric) => ({
          id: metric.key,
          name: metric.name,
          slug: metric.slug,
          valueType: metric.valueType,
          decimalPlaces: metric.decimalPlaces,
          currentValue: metric.currentValue,
          previousValue: metric.previousValue,
          comparison: calculateComparison({
            currentValue: metric.currentValue,
            previousValue: metric.previousValue,
            comparisonMode: metric.comparisonMode,
            performanceDirection: metric.performanceDirection,
          }),
        }));

      return {
        id: platform.key,
        name: platform.name,
        slug: platform.slug,
        category: platform.category,
        metrics,
        chartGroups: prepareMetricChartGroups(metrics),
      };
    });

  const allMetrics = platforms.flatMap((platform) => platform.metrics);
  const filledMetrics = allMetrics.filter((metric) => metric.currentValue !== null);
  const overview = {
    platformCount: platforms.length,
    metricTotal: allMetrics.length,
    metricFilled: filledMetrics.length,
    positiveCount: filledMetrics.filter(
      (metric) => metric.comparison.state === "positive",
    ).length,
    negativeCount: filledMetrics.filter(
      (metric) => metric.comparison.state === "negative",
    ).length,
    neutralCount: filledMetrics.filter(
      (metric) =>
        metric.comparison.state === "neutral" ||
        metric.comparison.state === "no_change",
    ).length,
    noPreviousCount: filledMetrics.filter(
      (metric) => metric.comparison.state === "no_previous",
    ).length,
  };

  const orderedLeadSources = source.leadSources.toSorted(
    (a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name),
  );

  const leadSourceGroups: ReportDashboardLeadSourceGroup[] = orderedLeadSources.map(
    (sourceGroup) => {
      const metrics: ReportDashboardLeadSourceMetric[] =
        sourceGroup.metrics && sourceGroup.metrics.length > 0
          ? sourceGroup.metrics
              .toSorted((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
              .map((metric) => ({
                id: metric.key,
                name: metric.name,
                slug: metric.slug,
                valueType: metric.valueType,
                performanceDirection: metric.performanceDirection,
                comparisonMode: metric.comparisonMode,
                decimalPlaces: metric.decimalPlaces,
                currentValue: metric.currentValue,
                previousValue: metric.previousValue,
                comparison: calculateComparison({
                  currentValue: metric.currentValue,
                  previousValue: metric.previousValue,
                  comparisonMode: metric.comparisonMode,
                  performanceDirection: metric.performanceDirection,
                }),
              }))
          : [
              {
                id: sourceGroup.key,
                name: "Leads",
                slug: "leads",
                valueType: sourceGroup.valueType ?? "integer",
                performanceDirection: sourceGroup.performanceDirection ?? "higher_is_better",
                comparisonMode: sourceGroup.comparisonMode ?? "percentage",
                decimalPlaces: sourceGroup.decimalPlaces ?? 0,
                currentValue: sourceGroup.currentValue ?? null,
                previousValue: sourceGroup.previousValue ?? null,
                comparison: calculateComparison({
                  currentValue: sourceGroup.currentValue ?? null,
                  previousValue: sourceGroup.previousValue ?? null,
                  comparisonMode: sourceGroup.comparisonMode ?? "percentage",
                  performanceDirection: sourceGroup.performanceDirection ?? "higher_is_better",
                }),
              },
            ];

      return {
        id: sourceGroup.key,
        name: sourceGroup.name,
        slug: sourceGroup.slug,
        metrics,
      };
    },
  );

  // Flat leadSources for backward compatibility
  const flatLeadSourceMetrics = leadSourceGroups.flatMap((group) => group.metrics);
  const leadCountSummary = summarizeLeadCountRows(leadSourceGroups);
  const leadCountMetricIds = new Set(leadCountSummary.rows.map(({ metricId }) => metricId));
  const leadTotal = leadCountSummary.currentTotal;
  const leadSources: ReportDashboardLeadSource[] = flatLeadSourceMetrics.map(
    (metric) => ({
      id: metric.id,
      name: metric.name,
      slug: metric.slug,
      valueType: metric.valueType,
      performanceDirection: metric.performanceDirection,
      comparisonMode: metric.comparisonMode,
      decimalPlaces: metric.decimalPlaces,
      currentValue: metric.currentValue,
      previousValue: metric.previousValue,
      sharePercentage: leadCountMetricIds.has(metric.id) && leadTotal !== null
        ? calculateLeadShare(metric.currentValue, leadTotal)
        : null,
      comparison: metric.comparison,
    }),
  );

  return {
    report: {
      id: source.report.id ?? "public-report",
      status: source.report.status,
      periodLabel: formatReportPeriod(source.report.periodStart),
      previousPeriodLabel: formatReportPeriod(source.report.previousPeriodStart),
      previousReportExists: source.report.previousReportExists,
    },
    client: {
      name: source.client.name,
      logoUrl,
      accentColor: normalizeReportAccent(source.client.primaryColor),
      website: source.client.website,
    },
    overview,
    platforms,
    leadSources,
    leadSourceGroups,
    leadTotal,
    filledLeadSourceCount: leadSources.filter(
      (leadSource) => leadSource.currentValue !== null,
    ).length,
  };
}

export function buildReportDashboardData(
  editorData: ReportEditorData,
  logoUrl: string | null,
) {
  return buildReportDashboardViewModel(
    createReportDashboardSource(editorData),
    logoUrl,
  );
}
