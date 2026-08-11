"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatMetricValue } from "@/lib/reports/value-format";
import type {
  ReportDashboardChartGroup,
  ReportDashboardMetric,
} from "@/types/report-dashboard";

const valueTypeLabels: Record<ReportDashboardMetric["valueType"], string> = {
  integer: "Valores inteiros",
  number: "Valores numéricos",
  decimal: "Valores decimais",
  percentage: "Percentuais",
  currency: "Valores monetários",
};

export function PlatformComparisonCharts({
  groups,
  currentPeriodLabel,
  previousPeriodLabel,
}: {
  groups: ReportDashboardChartGroup[];
  currentPeriodLabel: string;
  previousPeriodLabel: string;
}) {
  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.valueType} aria-label={valueTypeLabels[group.valueType]}>
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            {valueTypeLabels[group.valueType]}
          </p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {group.metrics.map((metric) => {
              const chartData = [
                {
                  period: previousPeriodLabel,
                  value: metric.previousValue,
                  tone: "previous",
                },
                {
                  period: currentPeriodLabel,
                  value: metric.currentValue,
                  tone: "current",
                },
              ];
              const description = `${metric.name}: ${previousPeriodLabel}, ${formatMetricValue(metric.previousValue, metric.valueType, metric.decimalPlaces)}; ${currentPeriodLabel}, ${formatMetricValue(metric.currentValue, metric.valueType, metric.decimalPlaces)}.`;

              return (
                <figure
                  key={metric.id}
                  className="report-avoid-break rounded-xl bg-card p-4 shadow-surface"
                >
                  <figcaption className="truncate text-sm font-medium">
                    {metric.name}
                  </figcaption>
                  <p className="sr-only">{description}</p>
                  <div
                    className="mt-3 h-40 w-full"
                    role="img"
                    aria-label={description}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={chartData}
                        margin={{ top: 8, right: 4, bottom: 0, left: 4 }}
                        accessibilityLayer
                      >
                        <CartesianGrid vertical={false} stroke="var(--border)" />
                        <XAxis
                          dataKey="period"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                          tickFormatter={(label) => String(label).split(" de ")[0]}
                        />
                        <YAxis hide domain={[0, "auto"]} />
                        <Tooltip
                          cursor={{ fill: "var(--muted)" }}
                          contentStyle={{
                            borderColor: "var(--border)",
                            borderRadius: 8,
                            background: "var(--card)",
                            boxShadow: "0 14px 34px -24px rgba(15, 23, 42, 0.35)",
                          }}
                          formatter={(value) => [
                            formatMetricValue(
                              Number(value),
                              metric.valueType,
                              metric.decimalPlaces,
                            ),
                            metric.name,
                          ]}
                        />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]} maxBarSize={48}>
                          {chartData.map((entry) => (
                            <Cell
                              key={entry.period}
                              fill={
                                entry.tone === "current"
                                  ? "var(--report-accent)"
                                  : "var(--novelo-lilac)"
                              }
                              fillOpacity={entry.tone === "current" ? 0.9 : 0.65}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </figure>
              );
            })}
          </div>
        </section>
      ))}
      <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground" aria-label="Legenda dos gráficos">
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-sm bg-novelo-lilac" aria-hidden="true" />
          {previousPeriodLabel}
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2.5 rounded-sm bg-[var(--report-accent)]" aria-hidden="true" />
          {currentPeriodLabel}
        </span>
      </div>
    </div>
  );
}
