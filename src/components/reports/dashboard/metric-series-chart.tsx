"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  Rectangle,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type BarShapeProps,
} from "recharts";
import { Minus } from "lucide-react";

import { formatMetricValue } from "@/lib/reports/value-format";
import {
  getTrendPresentation,
  isZeroOnlySeries,
  regularChartTicks,
  type TrendPoint,
} from "@/lib/reports/visualizations";
import type { ReportDashboardMetric } from "@/types/report-dashboard";

type Series = {
  points: TrendPoint[];
  metric: string;
  valueType: ReportDashboardMetric["valueType"];
  decimalPlaces: number;
  mode: "summary" | "bars" | "line";
  showMissingPeriodNote?: boolean;
};

function MetricBar({ x, y, width, height, fill, value, isActive }: BarShapeProps) {
  const negative = typeof value === "number" && value < 0;
  return (
    <Rectangle
      x={x}
      y={Math.min(y, y + height)}
      width={width}
      height={Math.abs(height)}
      fill={fill}
      radius={negative ? [0, 0, 5, 5] : [5, 5, 0, 0]}
      opacity={isActive ? 0.78 : 1}
    />
  );
}

function PointValue({ point, metric, format }: {
  point: TrendPoint;
  metric: string;
  format: (value: number) => string;
}) {
  const value = point.missingPeriod
    ? "Mês fora deste consolidado"
    : point.metricIncluded === false
      ? "Métrica não incluída neste relatório"
      : point.value === null
        ? "Métrica não informada"
        : format(point.value);

  return (
    <div className="mt-1.5 rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-floating">
      <p className="font-semibold text-foreground">{point.label}</p>
      <p className="mt-0.5 text-muted-foreground">{metric}: <span className="font-medium text-foreground">{value}</span></p>
    </div>
  );
}

export function MetricSeriesChart({ points, metric, valueType, decimalPlaces, mode, showMissingPeriodNote = true }: Series) {
  const format = (value: number) => formatMetricValue(value, valueType, decimalPlaces);
  const noMovement = isZeroOnlySeries(points);
  const presentation = mode === "summary" || getTrendPresentation(points) === "summary"
    ? "summary"
    : mode;
  const fullDescription = points.map(({ label, value, missingPeriod, metricIncluded }) => {
    const detail = missingPeriod
      ? "período fora do consolidado"
      : metricIncluded === false
        ? "métrica não incluída no relatório"
        : value === null
          ? "métrica não informada"
          : format(value);
    return `${label}: ${detail}`;
  }).join(". ");

  if (noMovement || presentation === "summary") {
    const status = noMovement ? "Sem movimentação" : "Sem tendência suficiente";
    const valueGridClass = points.length === 1
      ? "grid-cols-1"
      : points.length === 2
        ? "grid-cols-2"
        : points.length === 3
          ? "grid-cols-3"
          : points.length === 4
            ? "grid-cols-2 sm:grid-cols-4"
            : "grid-cols-2 sm:grid-cols-3";
    return (
      <figure className="min-w-0" aria-label={`${metric}: ${fullDescription}`}>
        <figcaption className="sr-only">{fullDescription}</figcaption>
        <div
          className="flex h-52 min-w-0 flex-col items-center justify-center gap-2 px-2 py-3 text-center"
          role="note"
          aria-label={`${metric}: ${status}`}
        >
          <Minus className="size-4 text-muted-foreground" aria-hidden="true" />
          <p className="text-sm font-semibold text-foreground">{status}</p>
          <dl className={`grid w-full max-w-xl ${valueGridClass} gap-x-4 gap-y-2 text-center`}>
            {points.map(({ label, value, missingPeriod, metricIncluded }) => {
              const periodLabel = missingPeriod ? label.split(" — ")[0] : label;
              const displayedValue = missingPeriod
                ? "Fora do consolidado"
                : metricIncluded === false
                  ? "Métrica não incluída"
                  : value === null
                    ? "Não informado"
                    : format(value);
              return (
                <div key={label} className="min-w-0">
                  <dt className="truncate text-[11px] text-muted-foreground" title={periodLabel}>{periodLabel}</dt>
                  <dd className="truncate text-sm font-semibold tabular-nums text-foreground" title={displayedValue}>{displayedValue}</dd>
                </div>
              );
            })}
          </dl>
        </div>
      </figure>
    );
  }

  const values = points.flatMap(({ value }) => value === null ? [] : [value]);
  const ticks = regularChartTicks(values, presentation === "bars", decimalPlaces);
  const chartTicks = new Map(points.map(({ label, tick }) => [label, tick]));
  const latest = points.reduce((last, point, index) => point.value === null ? last : index, -1);
  const axisWidth = Math.min(108, Math.max(45, ...ticks.map((tick) => format(tick).length * 6 + 8)));
  const margin = { top: 28, right: 14, bottom: 42, left: 0 };
  const minWidth = Math.max(280, points.length * 48);
  const tooltip = ({ active, label }: { active?: boolean; label?: string | number }) => {
    if (!active) return null;
    const point = points.find(({ label: pointLabel }) => pointLabel === String(label));
    return point ? <PointValue point={point} metric={metric} format={format} /> : null;
  };
  const axes = (
    <>
      <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
      <XAxis
        dataKey="label"
        tickFormatter={(label) => chartTicks.get(String(label)) ?? String(label)}
        tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
        minTickGap={0}
        interval={0}
        tickLine={false}
        axisLine={false}
      />
      <YAxis
        width={axisWidth}
        tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
        tickFormatter={format}
        domain={[ticks[0], ticks[ticks.length - 1]]}
        ticks={ticks}
        tickLine={false}
        axisLine={false}
      />
      <Tooltip
        cursor={false}
        filterNull={false}
        content={tooltip}
        contentStyle={{
          background: "transparent",
          border: 0,
          borderRadius: 10,
          padding: 0,
          boxShadow: "none",
        }}
      />
    </>
  );

  return (
    <figure className="min-w-0" aria-label={`${metric}: ${fullDescription}`}>
      <figcaption className="sr-only">{fullDescription}</figcaption>
      <div className="h-52 min-w-0 overflow-x-auto overflow-y-hidden">
        <div className="h-full" style={{ width: "100%", minWidth: `${minWidth}px` }}>
          <ResponsiveContainer width="100%" height="100%">
            {presentation === "bars" ? (
              <BarChart data={points} accessibilityLayer margin={margin}>
                {axes}
                <ReferenceLine y={0} stroke="var(--muted-foreground)" />
                <Bar dataKey="value" maxBarSize={50} isAnimationActive={false} shape={MetricBar} activeBar={MetricBar}>
                  {points.map(({ label }, index) => (
                    <Cell key={label} fill={index === latest ? "var(--chart-current)" : "var(--chart-previous)"} />
                  ))}
                  <LabelList dataKey="value" content={({ value, viewBox }) => {
                    if (typeof value !== "number" || !viewBox || !("x" in viewBox) || !("y" in viewBox) ||
                      !("upperWidth" in viewBox) || !("height" in viewBox)) return null;
                    const { x, y, upperWidth, height } = viewBox;
                    if (typeof x !== "number" || typeof y !== "number" ||
                      typeof upperWidth !== "number" || typeof height !== "number") return null;
                    const label = format(value);
                    if (label.length > 10 || upperWidth < 1) return null;
                    const top = Math.min(y, y + height);
                    const labelY = value < 0
                      ? (top < margin.top + 16 ? top + 14 : top - 7)
                      : top - 7;
                    return (
                      <text
                        x={x + upperWidth / 2}
                        y={labelY}
                        textAnchor="middle"
                        fill="var(--foreground)"
                        fontSize={10}
                        fontWeight={600}
                        paintOrder="stroke"
                        stroke="var(--background)"
                        strokeWidth={3}
                        strokeLinejoin="round"
                      >
                        {label}
                      </text>
                    );
                  }} />
                </Bar>
              </BarChart>
            ) : (
              <LineChart data={points} accessibilityLayer margin={margin}>
                {axes}
                <Line
                  dataKey="value"
                  type="linear"
                  connectNulls={false}
                  stroke="var(--chart-current-outline)"
                  strokeWidth={2}
                  dot={{ r: 3, fill: "var(--chart-current)", stroke: "var(--chart-current-outline)", strokeWidth: 1 }}
                  activeDot={{ r: 5, fill: "var(--chart-current)", stroke: "var(--foreground)", strokeWidth: 1.5 }}
                  isAnimationActive={false}
                />
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>
      {showMissingPeriodNote && points.some(({ missingPeriod }) => missingPeriod) ? (
        <p className="mt-1 text-xs text-muted-foreground">* mês fora deste consolidado. As lacunas não representam zero.</p>
      ) : null}
    </figure>
  );
}
