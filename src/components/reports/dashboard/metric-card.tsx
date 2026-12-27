import { ComparisonIndicator } from "@/components/reports/comparison-indicator";
import { formatComparisonValue, formatMetricValue } from "@/lib/reports/value-format";
import type { ReportDashboardMetric } from "@/types/report-dashboard";

export function MetricCard({ metric }: { metric: ReportDashboardMetric }) {
  const format = (value: number | null) => formatMetricValue(value, metric.valueType, metric.decimalPlaces);
  return (
    <article className="report-avoid-break min-w-0 space-y-2">
      <p className="text-sm font-medium wrap-break-word text-muted-foreground">{metric.name}</p>
      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
      <p className="font-heading text-3xl font-bold tracking-tight wrap-break-word tabular-nums">
        {metric.currentValue === null ? <span className="text-base font-medium text-muted-foreground">Não informado</span> : format(metric.currentValue)}
      </p>
      {metric.comparison.variation !== null ? (
        <ComparisonIndicator variant="compact" state={metric.comparison.state} variation={metric.comparison.variation}
          value={formatComparisonValue(metric.comparison, metric.valueType, metric.decimalPlaces)} />
      ) : null}
      </div>
      {metric.previousValue !== null ? (
        <p className="text-xs text-muted-foreground"><span className="font-medium text-foreground tabular-nums">{format(metric.previousValue)}</span> no período anterior</p>
      ) : null}
    </article>
  );
}
