import { MetricSeriesChart } from "@/components/reports/dashboard/metric-series-chart";
import type { MetricTrend } from "@/lib/reports/visualizations";

export function TrendChart({
  trend,
  showMissingPeriodNote = true,
}: {
  trend: MetricTrend;
  showMissingPeriodNote?: boolean;
}) {
  return (
    <MetricSeriesChart
      points={trend.points}
      metric={trend.metric}
      valueType={trend.valueType}
      decimalPlaces={trend.decimalPlaces}
      mode={trend.presentation}
      showMissingPeriodNote={showMissingPeriodNote}
    />
  );
}
