"use client";

import { lazy, Suspense } from "react";

import type {
  ReportDashboardChartGroup,
  ReportDashboardLeadSource,
} from "@/types/report-dashboard";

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
    <figure className="mt-5" aria-hidden="true">
      <div
        className="w-full"
        style={{ height: Math.max(220, sourceCount * 46) }}
      />
    </figure>
  );
}

function PlatformComparisonChartsFallback({
  groups,
}: {
  groups: ReportDashboardChartGroup[];
}) {
  return (
    <div className="space-y-6" aria-hidden="true">
      {groups.map((group) => (
        <section key={group.valueType}>
          <div className="mb-3 h-[18px]" />
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {group.metrics.map((metric) => (
              <div key={metric.id} className="h-56 rounded-xl bg-card" />
            ))}
          </div>
        </section>
      ))}
      <div className="h-5" />
    </div>
  );
}

export function DeferredLeadSourcesChart({
  sources,
  periodLabel,
}: {
  sources: ReportDashboardLeadSource[];
  periodLabel: string;
}) {
  return (
    <Suspense fallback={<LeadSourcesChartFallback sourceCount={sources.length} />}>
      <LeadSourcesChart sources={sources} periodLabel={periodLabel} />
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
