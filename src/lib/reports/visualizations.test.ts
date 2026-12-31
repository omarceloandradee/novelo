import assert from "node:assert/strict";
import { test } from "node:test";

import { buildReportDashboardViewModel } from "./dashboard";
import { buildMetricTrends, comparableResults, comparisonChartGroups, formatTrendTick, getTrendPresentation, isZeroOnlyLeadCountRows, isZeroOnlySeries, leadCountRanking, regularChartTicks, summarizeLeadCountRows } from "./visualizations";
import type { ReportDashboardSource, ReportDashboardSourceMetric } from "@/types/report-dashboard";

function metric(currentValue: number | null, previousValue: number | null, comparisonMode: ReportDashboardSourceMetric["comparisonMode"] = "percentage"): ReportDashboardSourceMetric {
  return { key: "reach", name: "Alcance", slug: "reach", valueType: "integer", performanceDirection: "higher_is_better", comparisonMode, decimalPlaces: 0, sortOrder: 0, currentValue, previousValue };
}

function period(periodStart: string, value: ReportDashboardSourceMetric) {
  const source: ReportDashboardSource = {
    report: { status: "published", periodStart, previousPeriodStart: "2025-12-01", previousReportExists: value.previousValue !== null },
    client: { name: "Cliente sintético", logoPath: null, primaryColor: null, website: null },
    platforms: [{ key: "ig", slug: "instagram", name: "Instagram", category: "social", sortOrder: 0, metrics: [value] }],
    leadSources: [],
  };
  return { periodStart, data: buildReportDashboardViewModel(source, null) };
}

test("excludes missing and disabled comparisons while preserving negative and zero comparisons", () => {
  assert.deepEqual(comparableResults(period("2026-01-01", metric(0, 3)).data), { positive: 0, negative: 1, neutral: 0 });
  assert.equal(comparableResults(period("2026-01-01", metric(0, 0)).data).neutral, 1);
  assert.equal(comparableResults(period("2026-01-01", metric(2, 1, "none")).data).neutral, 0);
  assert.equal(comparableResults(period("2026-01-01", metric(2, null)).data).neutral, 0);
});

test("uses summaries for isolated observations and bars when a temporal trend has gaps", () => {
  const jan = period("2026-01-01", metric(0, 80));
  const mar = period("2026-03-01", metric(4, 50));
  const apr = period("2026-04-01", metric(6, null));
  const [single] = buildMetricTrends([jan]);
  assert.equal(single.presentation, "summary");
  assert.deepEqual(single.points.map(({ value }) => value), [0]);
  const [bars] = buildMetricTrends([mar, jan]);
  assert.equal(bars.presentation, "bars");
  assert.deepEqual(bars.points.map(({ value }) => value), [0, null, 4]);
  assert.equal(bars.points[1].missingPeriod, true);
  assert.equal(bars.points[2].metricIncluded, true);
  assert.equal(bars.points[1].tick.endsWith("*"), true);
  const [timeline] = buildMetricTrends([mar, jan, apr]);
  assert.equal(timeline.presentation, "bars");
  assert.deepEqual(timeline.points.map(({ value }) => value), [0, null, 4, 6]);
  assert.equal(buildMetricTrends([jan, period("2026-02-01", { ...metric(4, null), valueType: "currency" })]).length, 2);
});

test("uses a line only for at least three consecutive observed periods", () => {
  const consecutive = [
    period("2026-01-01", metric(2, null)),
    period("2026-02-01", metric(4, null)),
    period("2026-03-01", metric(7, null)),
  ];
  const [trend] = buildMetricTrends(consecutive);
  assert.equal(trend.presentation, "line");

  assert.equal(getTrendPresentation([
    { label: "Jan", tick: "jan/26", value: 2 },
    { label: "Fev", tick: "fev/26", value: null, missingPeriod: true },
    { label: "Mar", tick: "mar/26", value: 7 },
  ]), "bars");
  assert.equal(getTrendPresentation([
    { label: "Jan", tick: "jan/26", value: null },
    { label: "Fev", tick: "fev/26", value: 7 },
    { label: "Mar", tick: "mar/26", value: null },
  ]), "summary");
});

test("allows one valid metric comparison and skips missing values", () => {
  assert.equal(comparisonChartGroups(period("2026-01-01", metric(0, 1)).data.platforms[0].metrics)[0].metrics.length, 1);
  assert.deepEqual(comparisonChartGroups(period("2026-01-01", metric(0, null)).data.platforms[0].metrics), []);
});

test("ranks explicit lead counts only and preserves a measured zero", () => {
  const report = period("2026-01-01", metric(2, 1)).data;
  const comparison = report.platforms[0].metrics[0].comparison;
  const group = (id: string, slug: string, value: number, valueType: "integer" | "currency" = "integer") => ({
    id, name: id, slug: id,
    metrics: [{ id, slug, name: slug, valueType, performanceDirection: "higher_is_better" as const, comparisonMode: "percentage" as const, decimalPlaces: 0, currentValue: value, previousValue: null, comparison }],
  });
  assert.deepEqual(leadCountRanking([group("a", "leads", 0), group("b", "leads", 3), group("c", "cpl", 20, "currency")]).map(({ value }) => value), [3, 0]);
});

test("aggregates lead origins only when every source exposes a valid explicit integer count", () => {
  const comparison = period("2026-01-01", metric(2, 1)).data.platforms[0].metrics[0].comparison;
  const group = (id: string, slug: string, value: number | null, valueType: "integer" | "currency" = "integer") => ({
    id, name: id, slug,
    metrics: [{ id, slug: "leads", name: "Leads", valueType, performanceDirection: "higher_is_better" as const, comparisonMode: "percentage" as const, decimalPlaces: 0, currentValue: value, previousValue: value, comparison }],
  });
  const complete = summarizeLeadCountRows([group("site", "site", 3), group("mail", "newsletter", 0)]);
  assert.equal(complete.currentTotal, 3);
  assert.equal(complete.distributionAvailable, true);
  assert.equal(complete.previousTotal, 3);
  assert.equal(summarizeLeadCountRows([group("site", "site", 3), group("mail", "newsletter", null)]).currentTotal, null);
  assert.equal(summarizeLeadCountRows([group("site", "site", 3), group("revenue", "revenue", 8, "currency")]).currentTotal, null);
});

test("all-zero helper preserves the distinction between zero and absent data", () => {
  assert.equal(isZeroOnlySeries([{ label: "Jan", tick: "jan/26", value: 0 }]), false);
  assert.equal(isZeroOnlySeries([{ label: "Jan", tick: "jan/26", value: 0 }, { label: "Fev", tick: "fev/26", value: 0 }]), true);
  assert.equal(isZeroOnlySeries([{ label: "Jan", tick: "jan/26", value: 0 }, { label: "Fev", tick: "fev/26", value: null }]), false);
  assert.equal(isZeroOnlySeries([{ label: "Jan", tick: "jan/26", value: 0 }, { label: "Fev", tick: "fev/26", value: -1 }]), false);
  assert.equal(isZeroOnlySeries([
    { label: "Jan", tick: "jan/26", value: 0 },
    { label: "Fev", tick: "fev/26", value: null, missingPeriod: true },
    { label: "Mar", tick: "mar/26", value: 0 },
  ]), true);
  assert.equal(isZeroOnlySeries([
    { label: "Jan", tick: "jan/26", value: 0 },
    { label: "Fev", tick: "fev/26", value: null, metricIncluded: false },
    { label: "Mar", tick: "mar/26", value: 0 },
  ]), false);
  assert.equal(isZeroOnlySeries([
    { label: "Jan", tick: "jan/26", value: 0 },
    { label: "Fev", tick: "fev/26", value: 0, metricIncluded: false },
  ]), false);
  assert.equal(formatTrendTick("2026-01-01", true).endsWith("*"), true);
});

test("lead origin no-movement summary requires explicit zero values in both periods", () => {
  assert.equal(isZeroOnlyLeadCountRows([{ currentValue: 0, previousValue: 0 }], true), true);
  assert.equal(isZeroOnlyLeadCountRows([{ currentValue: 0, previousValue: 0 }], false), false);
  assert.equal(isZeroOnlyLeadCountRows([{ currentValue: 0, previousValue: null }], false), true);
  assert.equal(isZeroOnlyLeadCountRows([{ currentValue: 0, previousValue: null }], true), false);
  assert.equal(isZeroOnlyLeadCountRows([
    { currentValue: 0, previousValue: 0 },
    { currentValue: 1, previousValue: 0 },
  ], true), false);
  assert.equal(isZeroOnlyLeadCountRows([
    { currentValue: 0, previousValue: 0 },
    { currentValue: null, previousValue: 0 },
  ], true), false);
});

test("bar ticks use regular intervals with zero across signed and flat series", () => {
  assert.deepEqual(regularChartTicks([-9, 6], true, 0), [-10, -5, 0, 5, 10]);
  assert.deepEqual(regularChartTicks([0, 0], true, 0), [0, 1]);
  assert.deepEqual(regularChartTicks([0, 0.3], true, 2), [0, 0.1, 0.2, 0.3]);
  const line = regularChartTicks([32, 33.5], false, 1);
  assert.ok(line[0] > 0);
  assert.ok(line.at(-1)! >= 33.5);
});
