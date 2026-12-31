"use client";

import { lazy, Suspense } from "react";

import type {
  ReportDashboardChartGroup,
} from "@/types/report-dashboard";
import type { LeadCountRow } from "@/lib/reports/visualizations";

const LeadSourcesChart = lazy(() =>
  import("./lead-sources-chart").then((module) => ({
    default: module.LeadSourcesChart,
  })),
);

const PlatformComparisonCharts = lazy(() =>
  import("./platform-comparison-charts").then((module) => ({
    default: module.PlatformComparisonCharts,
  })),
);

function LeadSourcesChartFallback({ sourceCount }: { sourceCount: number }) {
  return (
    <figure aria-hidden="true">
      <div className="mb-3 h-4" />
      <div
        className="w-full"
        style={{ height: Math.max(190, sourceCount * 42) }}
      />
    </figure>
  );
}

function PlatformComparisonChartsFallback({
  groups,
}: {
  groups: ReportDashboardChartGroup[];
}) {
  const metrics = groups.flatMap(({ metrics: groupMetrics }) => groupMetrics);
  return (
    <div className="grid gap-x-6 gap-y-3 lg:grid-cols-2" aria-hidden="true">
      {metrics.map((metric, index) => (
        <figure
          key={metric.id}
          className={`min-w-0 ${metrics.length > 1 && metrics.length % 2 === 1 && index === metrics.length - 1 ? "lg:col-span-2 lg:w-1/2 lg:justify-self-center" : ""}`}
        >
          <div className="mb-2 h-5" />
          <div className="h-52" />
        </figure>
      ))}
      <div className="col-span-full flex gap-5 py-1">
        <span className="h-3 w-24" />
        <span className="h-3 w-28" />
      </div>
    </div>
  );
}

export function DeferredLeadSourcesChart({
  sources,
  currentPeriodLabel,
  previousPeriodLabel,
  distributionTotal,
}: {
  sources: LeadCountRow[];
  currentPeriodLabel: string;
  previousPeriodLabel: string;
  distributionTotal: number | null;
}) {
  const chartSources = sources.filter(({ currentValue, previousValue }) => currentValue !== null || previousValue !== null);
  return (
    <Suspense fallback={<LeadSourcesChartFallback sourceCount={chartSources.length} />}>
      <LeadSourcesChart
        sources={sources}
        currentPeriodLabel={currentPeriodLabel}
        previousPeriodLabel={previousPeriodLabel}
        distributionTotal={distributionTotal}
      />
    </Suspense>
  );
}

export function DeferredPlatformComparisonCharts({
  groups,
  currentPeriodLabel,
  previousPeriodLabel,
}: {
  groups: ReportDashboardChartGroup[];
  currentPeriodLabel: string;
  previousPeriodLabel: string;
}) {
  return (
    <Suspense fallback={<PlatformComparisonChartsFallback groups={groups} />}>
      <PlatformComparisonCharts
        groups={groups}
        currentPeriodLabel={currentPeriodLabel}
        previousPeriodLabel={previousPeriodLabel}
      />
    </Suspense>
  );
}
