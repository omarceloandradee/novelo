import { MetricCard } from "@/components/reports/dashboard/metric-card";
import { cn } from "@/lib/utils";
import type { ReportDashboardMetric } from "@/types/report-dashboard";

export function MetricGrid({ metrics }: { metrics: ReportDashboardMetric[] }) {
  const filled = metrics.filter((metric) => metric.currentValue !== null);
  const missing = metrics.filter((metric) => metric.currentValue === null);
  return (
    <>
      <div className={cn(
        "grid min-w-0 gap-x-6 gap-y-5 py-5",
        filled.length > 1 && "sm:grid-cols-2",
        filled.length === 3 && "lg:grid-cols-3",
        filled.length > 3 && "xl:grid-cols-4",
      )}>
        {filled.map((metric) => <MetricCard key={metric.id} metric={metric} />)}
      </div>
      {missing.length ? (
        <details className="pb-4 text-sm text-muted-foreground">
          <summary className="cursor-pointer focus-visible:outline-2 focus-visible:outline-ring">
            {missing.length} {missing.length === 1 ? "métrica não informada" : "métricas não informadas"}
          </summary>
          <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1">{missing.map((metric) => <li key={metric.id}>{metric.name}</li>)}</ul>
        </details>
      ) : null}
    </>
  );
}
