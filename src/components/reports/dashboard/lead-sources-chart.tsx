"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatMetricValue } from "@/lib/reports/value-format";
import type { ReportDashboardLeadSource } from "@/types/report-dashboard";

export function LeadSourcesChart({
  sources,
  periodLabel,
}: {
  sources: ReportDashboardLeadSource[];
  periodLabel: string;
}) {
  const chartData = sources
    .filter((source) => source.currentValue !== null)
    .map((source) => ({ name: source.name, value: source.currentValue }));
  const description = chartData
    .map((source) => `${source.name}: ${source.value ?? 0}`)
    .join("; ");

  return (
    <figure className="mt-5">
      <figcaption className="sr-only">
        Distribuição das origens de leads em {periodLabel}: {description}.
      </figcaption>
      <div
        className="w-full"
        style={{ height: Math.max(220, chartData.length * 46) }}
        role="img"
        aria-label={`Distribuição das origens de leads em ${periodLabel}: ${description}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={chartData}
            layout="vertical"
            margin={{ top: 4, right: 12, bottom: 4, left: 0 }}
            accessibilityLayer
          >
            <CartesianGrid horizontal={false} stroke="var(--border)" />
            <XAxis type="number" hide domain={[0, "auto"]} />
            <YAxis
              type="category"
              dataKey="name"
              axisLine={false}
              tickLine={false}
              width={110}
              tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)" }}
              contentStyle={{
                borderColor: "var(--border)",
                borderRadius: 10,
                background: "var(--card)",
              }}
              formatter={(value) => [
                formatMetricValue(Number(value), "integer", 0),
                periodLabel,
              ]}
            />
            <Bar
              dataKey="value"
              fill="var(--report-accent)"
              fillOpacity={0.88}
              radius={[0, 6, 6, 0]}
              maxBarSize={26}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </figure>
  );
}
