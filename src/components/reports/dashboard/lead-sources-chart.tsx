"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { TooltipContentProps } from "recharts";
import { Minus } from "lucide-react";

import { formatMetricValue } from "@/lib/reports/value-format";
import { isZeroOnlyLeadCountRows, type LeadCountRow } from "@/lib/reports/visualizations";

const categoryColor = (index: number) => `var(--lead-category-${(index % 8) + 1})`;

function LeadBarsTooltip({
  active,
  label,
  payload,
  currentPeriodLabel,
  previousPeriodLabel,
}: Pick<TooltipContentProps<number, string>, "active" | "label" | "payload"> & {
  currentPeriodLabel: string;
  previousPeriodLabel: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-floating">
      <p className="font-semibold text-foreground">{String(label)}</p>
      <dl className="mt-1 space-y-1">
        {payload.map((item) => (
          <div key={String(item.dataKey)} className="flex items-center justify-between gap-5">
            <dt className="text-muted-foreground">
              {item.dataKey === "current" ? currentPeriodLabel : previousPeriodLabel}
            </dt>
            <dd className="font-semibold tabular-nums text-foreground">
              {item.value == null ? "Não informado" : formatMetricValue(Number(item.value), "integer", 0)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function LeadSourcesChart({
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
  const chartData = sources.filter(({ currentValue, previousValue }) => currentValue !== null || previousValue !== null);
  if (!chartData.length) return null;
  const noMovement = isZeroOnlyLeadCountRows(chartData, Boolean(previousPeriodLabel));
  const maxBarValue = Math.max(0, ...chartData.flatMap(({ currentValue, previousValue }) => [currentValue ?? 0, previousValue ?? 0]));
  const chartMaximum = maxBarValue > 0 ? maxBarValue * 1.25 : 1;
  const formatBarLabel = (value: unknown) => {
    if (typeof value !== "number" || value === 0) return "";
    const formatted = formatMetricValue(value, "integer", 0);
    return formatted.length <= 6 ? formatted : "";
  };
  const description = chartData.map(({ name, currentValue, previousValue }) =>
    `${name}: ${currentValue === null ? "não informado" : currentValue} em ${currentPeriodLabel}` +
    (previousPeriodLabel ? `; ${previousValue === null ? "sem valor anterior" : previousValue} em ${previousPeriodLabel}` : ""),
  ).join(". ");
  const total = distributionTotal ?? 0;
  const totalLabel = formatMetricValue(total, "integer", 0);
  const totalFontSize = totalLabel.length > 10
    ? "0.65rem"
    : totalLabel.length > 8
      ? "0.8rem"
      : totalLabel.length > 6
        ? "1rem"
        : totalLabel.length > 4
          ? "1.25rem"
          : "1.5rem";
  const donutSegments = sources.map((source, index) => {
    const value = source.currentValue ?? 0;
    const offset = sources.slice(0, index).reduce((sum, prior) => sum + (prior.currentValue ?? 0), 0);
    return { ...source, index, value, offset };
  });

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(14rem,0.65fr)] lg:gap-7">
      <figure className="min-w-0" aria-label={`Comparação de leads por origem: ${description}`}>
        <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-sm font-semibold">Registros por origem</span>
          <span className="text-xs text-muted-foreground">Comparação por período</span>
        </figcaption>
        {noMovement ? (
          <div
            className="flex h-52 min-w-0 flex-col items-center justify-center gap-2 px-2 py-3 text-center"
            role="note"
            aria-label={`Sem movimentação. ${previousPeriodLabel || "Sem histórico"}: ${previousPeriodLabel ? "zero" : "sem histórico"}. ${currentPeriodLabel}: zero.`}
          >
            <Minus className="size-4 text-muted-foreground" aria-hidden="true" />
            <p className="text-sm font-semibold text-foreground">Sem movimentação</p>
            <dl className="grid w-full max-w-lg grid-cols-2 gap-x-4 gap-y-2 text-center">
              {[
                { label: previousPeriodLabel || "Período anterior", value: previousPeriodLabel ? "0" : "Sem histórico" },
                { label: currentPeriodLabel, value: "0" },
              ].map(({ label, value }) => (
                <div key={label} className="min-w-0">
                  <dt className="truncate text-[11px] text-muted-foreground" title={label}>{label}</dt>
                  <dd className="text-sm font-semibold tabular-nums text-foreground">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        ) : (
          <>
            <div className="w-full" style={{ height: Math.max(190, chartData.length * 42) }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData.map(({ name, currentValue, previousValue }) => ({
                    name,
                    current: currentValue,
                    previous: previousValue,
                  }))}
                  layout="vertical"
                  margin={{ top: 4, right: 20, bottom: 4, left: 0 }}
                  accessibilityLayer
                  barGap={3}
                  barCategoryGap="22%"
                >
                  <CartesianGrid horizontal={false} stroke="var(--border)" />
                  <XAxis type="number" hide domain={[0, chartMaximum]} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    width={116}
                    tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                    tickFormatter={(value) => String(value).length > 18 ? `${String(value).slice(0, 17)}…` : String(value)}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--muted)" }}
                    content={(props) => (
                      <LeadBarsTooltip
                        active={props.active}
                        label={props.label}
                        payload={props.payload}
                        currentPeriodLabel={currentPeriodLabel}
                        previousPeriodLabel={previousPeriodLabel}
                      />
                    )}
                  />
                  {previousPeriodLabel ? (
                    <Bar dataKey="previous" name="previous" fill="var(--chart-previous)" radius={[0, 4, 4, 0]} maxBarSize={12} isAnimationActive={false}>
                      <LabelList dataKey="previous" position="right" offset={4} formatter={formatBarLabel} fill="var(--foreground)" fontSize={9} />
                    </Bar>
                  ) : null}
                  <Bar dataKey="current" name="current" fill="var(--chart-current)" stroke="var(--chart-current-outline)" strokeWidth={0.75} radius={[0, 4, 4, 0]} maxBarSize={12} isAnimationActive={false}>
                    <LabelList dataKey="current" position="right" offset={4} formatter={formatBarLabel} fill="var(--foreground)" fontSize={9} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-xs text-muted-foreground" aria-label="Legenda">
              {previousPeriodLabel ? <span className="inline-flex items-center gap-2"><span className="size-2.5 rounded-sm bg-chart-previous" aria-hidden="true" />{previousPeriodLabel}</span> : null}
              <span className="inline-flex items-center gap-2"><span className="size-2.5 rounded-sm bg-chart-current" aria-hidden="true" />{currentPeriodLabel}</span>
            </div>
          </>
        )}
      </figure>

      {distributionTotal !== null ? (
        <figure className="min-w-0 pt-2 lg:pt-0" aria-label={`Distribuição de ${formatMetricValue(total, "integer", 0)} registros entre as origens informadas: ${description}`}>
          <figcaption className="text-sm font-semibold">Distribuição dos registros por origem</figcaption>
          <p className="mt-1 text-xs text-muted-foreground">Participação sobre os registros informados.</p>
          <div className="mt-4 flex flex-wrap items-center gap-4">
            <div className="flex shrink-0 flex-col items-center gap-1.5">
              <div className="lead-distribution-donut relative grid size-32 place-items-center" aria-hidden="true">
                <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90">
                  {donutSegments.map(({ id, index, value, offset }) => {
                    if (!value || !total) return null;
                    return (
                      <circle
                        key={id}
                        cx="50"
                        cy="50"
                        r="41"
                        pathLength="100"
                        fill="none"
                        stroke={categoryColor(index)}
                        strokeWidth="9"
                        strokeDasharray={`${(value / total) * 100} 100`}
                        strokeDashoffset={-(offset / total) * 100}
                      />
                    );
                  })}
                </svg>
                {totalLabel.length <= 12 ? (
                  <strong
                    className="whitespace-nowrap px-1 font-bold leading-none tabular-nums"
                    style={{ fontSize: totalFontSize }}
                    title={totalLabel}
                  >
                    {totalLabel}
                  </strong>
                ) : null}
              </div>
              <span className="text-xs text-muted-foreground">
                {totalLabel.length > 12 ? <strong className="font-semibold text-foreground">{totalLabel} </strong> : null}
                registros informados
              </span>
            </div>
            <ul className="min-w-40 flex-1 space-y-2 text-xs">
              {sources.map((source, index) => {
                const value = source.currentValue ?? 0;
                const share = total ? (value / total) * 100 : 0;
                return (
                  <li key={source.id} className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ background: categoryColor(index) }} aria-hidden="true" />
                      <span className="truncate">{source.name}</span>
                    </span>
                    <span className="shrink-0 tabular-nums">{formatMetricValue(value, "integer", 0)} · {new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(share)}%</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </figure>
      ) : null}
    </div>
  );
}
