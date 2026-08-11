import { ComparisonIndicator } from "@/components/reports/comparison-indicator";
import { formatComparisonValue, formatMetricValue } from "@/lib/reports/value-format";
import { cn } from "@/lib/utils";
import type { ReportDashboardMetric } from "@/types/report-dashboard";

export function MetricCard({
  metric,
  featured = false,
  tone = "plain",
}: {
  metric: ReportDashboardMetric;
  featured?: boolean;
  tone?: "plain" | "lavender";
}) {
  const currentLabel = metric.currentValue === null
    ? "Não informado"
    : formatMetricValue(metric.currentValue, metric.valueType, metric.decimalPlaces);
  const previousLabel = metric.previousValue === null
    ? "Sem histórico anterior"
    : formatMetricValue(metric.previousValue, metric.valueType, metric.decimalPlaces);
  const variationLabel = metric.comparison.state === "no_previous"
    ? "Sem histórico anterior"
    : formatComparisonValue(metric.comparison, metric.valueType, metric.decimalPlaces);

  return (
    <article
      className={cn(
        "report-avoid-break flex min-h-56 flex-col rounded-2xl p-5 ring-1 ring-border/60 transition-transform duration-200 hover:-translate-y-0.5",
        featured
          ? "purple-surface bg-novelo-deep text-white shadow-elevated sm:col-span-2 xl:col-span-2"
          : tone === "lavender"
            ? "bg-surface-soft text-foreground"
            : "bg-surface-soft text-foreground",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className={cn("text-xs font-semibold uppercase tracking-[0.12em]", featured ? "text-white/42" : "text-muted-foreground")}>
          {metric.name}
        </p>
        <span className={cn("size-2 rounded-full", featured ? "bg-novelo-lilac" : "bg-[var(--report-accent)]")} aria-hidden="true" />
      </div>

      <p
        className={cn(
          "font-heading mt-7 text-3xl font-bold tracking-[-0.055em] tabular-nums sm:text-4xl",
          metric.currentValue === null && (featured ? "text-white/42" : "text-muted-foreground"),
        )}
      >
        {currentLabel}
      </p>

      <div className={cn("mt-auto flex flex-col gap-4 border-t pt-4 sm:flex-row sm:items-end sm:justify-between", featured ? "border-white/10" : "border-foreground/[0.07]")}>
        <div>
          <p className={cn("text-[10px] uppercase tracking-wide", featured ? "text-white/35" : "text-muted-foreground")}>Anterior</p>
          <p className={cn("mt-1 text-sm font-medium tabular-nums", featured && "text-white/78")}>{previousLabel}</p>
        </div>
        <ComparisonIndicator state={metric.comparison.state} value={variationLabel} />
      </div>
    </article>
  );
}
