"use client";

import { MetricSeriesChart } from "@/components/reports/dashboard/metric-series-chart";
import { cn } from "@/lib/utils";
import { formatMetricValue } from "@/lib/reports/value-format";
import type { ReportDashboardChartGroup } from "@/types/report-dashboard";

export function PlatformComparisonCharts({ groups, currentPeriodLabel, previousPeriodLabel }: {
  groups: ReportDashboardChartGroup[];
  currentPeriodLabel: string;
  previousPeriodLabel: string;
}) {
  const metrics = groups.flatMap(({ metrics }) => metrics);
  return (
    <div className="grid gap-x-6 gap-y-3 lg:grid-cols-2">
      {metrics.map((metric, index) => {
        const points = [
          { label: previousPeriodLabel, tick: previousPeriodLabel.split(" de ")[0], value: metric.previousValue },
          { label: currentPeriodLabel, tick: currentPeriodLabel.split(" de ")[0], value: metric.currentValue },
        ];
        return (
          <figure key={metric.id} className={cn(
            "report-avoid-break min-w-0 pt-1",
            metrics.length > 1 && metrics.length % 2 === 1 && index === metrics.length - 1 && "lg:col-span-2 lg:w-1/2 lg:justify-self-center",
          )}>
            <figcaption className="text-sm font-semibold">{metric.name}</figcaption>
            <p className="sr-only">{points.map(({ label, value }) => label + ": " + formatMetricValue(value, metric.valueType, metric.decimalPlaces)).join(" · ")}</p>
            <MetricSeriesChart points={points} metric={metric.name} valueType={metric.valueType} decimalPlaces={metric.decimalPlaces} mode="bars" />
          </figure>
        );
      })}
      <div className="col-span-full flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground" aria-label="Legenda">
        <span className="inline-flex items-center gap-2"><span className="size-2.5 rounded-sm bg-chart-previous" aria-hidden="true" />{previousPeriodLabel}</span>
        <span className="inline-flex items-center gap-2"><span className="size-2.5 rounded-sm bg-chart-current" aria-hidden="true" />{currentPeriodLabel}</span>
      </div>
    </div>
  );
}
