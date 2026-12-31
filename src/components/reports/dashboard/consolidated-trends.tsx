import { PlatformIcon } from "@/components/shared/platform-icon";
import { Minus, UsersRound } from "lucide-react";
import { TrendChart } from "@/components/reports/dashboard/trend-chart";
import { formatMetricValue } from "@/lib/reports/value-format";
import {
  buildMetricTrends,
  isZeroOnlySeries,
  regularChartTicks,
  type MetricTrend,
  type ReportPeriod,
} from "@/lib/reports/visualizations";

const PRINT_TRENDS_PER_PAGE = 4;

type TrendGroup = {
  key: string;
  kind: MetricTrend["kind"];
  slug: string;
  name: string;
  trends: MetricTrend[];
};

type TrendPrintPage = { key: string; group: TrendGroup; trends: MetricTrend[] };

function groupTrends(periods: ReportPeriod[]): TrendGroup[] {
  const groups = new Map<string, TrendGroup>();
  for (const trend of buildMetricTrends(periods)) {
    const key = trend.kind === "lead" ? "leads" : `platform:${trend.platformSlug}`;
    const group = groups.get(key) ?? {
      key,
      kind: trend.kind,
      slug: trend.platformSlug,
      name: trend.kind === "lead" ? "Leads por origem" : trend.platform,
      trends: [],
    };
    group.trends.push(trend);
    groups.set(key, group);
  }
  return [...groups.values()];
}

function trendPrintPages(periods: ReportPeriod[]): TrendPrintPage[] {
  const pages = groupTrends(periods).flatMap((group) => {
    const chunks: MetricTrend[][] = [];
    for (let start = 0; start < group.trends.length; start += PRINT_TRENDS_PER_PAGE) {
      chunks.push(group.trends.slice(start, start + PRINT_TRENDS_PER_PAGE));
    }
    return chunks.map((trends, index) => ({ key: `${group.key}-${index}`, group, trends }));
  });
  return pages;
}

export function getConsolidatedTrendPrintPageCount(periods: ReportPeriod[]) {
  return Math.max(1, trendPrintPages(periods).length);
}

function TrendValues({ trend, compactGaps = false }: { trend: MetricTrend; compactGaps?: boolean }) {
  const visiblePoints = trend.points.filter(({ missingPeriod }) => !compactGaps || !missingPeriod);
  const valueGridClass = visiblePoints.length === 4
    ? "sm:grid-cols-4"
    : visiblePoints.length === 3
      ? "sm:grid-cols-3"
      : "sm:grid-cols-2";
  return (
    <dl className={`mt-2 grid grid-cols-2 ${valueGridClass} gap-x-4 gap-y-1 text-[8pt] print-trend-values`}>
      {visiblePoints.map(({ value, label, missingPeriod, metricIncluded }) => (
        <div key={label} className="min-w-0">
          <dt className="truncate text-muted-foreground">{label}</dt>
          <dd className="font-medium tabular-nums">
            {missingPeriod
              ? "Mês não incluído"
              : metricIncluded === false
                ? "Métrica não incluída"
                : value === null
                  ? "Não informado"
                  : formatMetricValue(value, trend.valueType, trend.decimalPlaces)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function PrintTrendChart({ trend }: { trend: MetricTrend }) {
  const points = trend.points;
  const values = points.flatMap(({ value }) => value === null ? [] : [value]);
  const format = (value: number) => formatMetricValue(value, trend.valueType, trend.decimalPlaces);
  if (isZeroOnlySeries(points) || trend.presentation === "summary") {
    return (
      <div className="print-trend-zero" role="note" aria-label={isZeroOnlySeries(points) ? "Sem movimentação" : "Sem tendência suficiente"}>
        <Minus className="size-4 text-muted-foreground" aria-hidden="true" />
        <strong>{isZeroOnlySeries(points) ? "Sem movimentação" : "Sem tendência suficiente"}</strong>
      </div>
    );
  }

  const ticks = regularChartTicks(values, trend.presentation === "bars", trend.decimalPlaces);
  const min = ticks[0];
  const max = ticks[ticks.length - 1];
  const top = 18;
  const bottom = 116;
  const left = 58;
  const right = 390;
  // Keep the first and last marks away from the y-axis and the chart edge.
  const plotInset = points.length > 1 ? Math.min(18, (right - left) / (points.length * 3)) : 0;
  const y = (value: number) => bottom - ((value - min) / (max - min || 1)) * (bottom - top);
  const x = (index: number) => points.length === 1
    ? (left + right) / 2
    : left + plotInset + index * ((right - left - 2 * plotInset) / (points.length - 1));
  const zero = y(0);
  const lastObserved = points.map(({ value }) => value !== null).lastIndexOf(true);
  const barWidth = Math.min(24, (right - left) / Math.max(points.length, 2) * 0.5);

  return (
    <svg viewBox="0 0 410 154" className="print-trend-svg" role="img" aria-label={`${trend.platform} · ${trend.metric}: ${points.map(({ label, value, missingPeriod, metricIncluded }) => `${label}: ${missingPeriod ? "mês não incluído" : metricIncluded === false ? "métrica não incluída" : value === null ? "não informado" : format(value)}`).join("; ")}`}>
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} stroke="var(--border)" strokeDasharray="3 3" />
          <text x={left - 5} y={y(tick) + 3} textAnchor="end" className="print-trend-axis-label">{format(tick)}</text>
        </g>
      ))}
      {min <= 0 && max >= 0 ? <line x1={left} x2={right} y1={zero} y2={zero} stroke="#777777" strokeWidth="1.1" /> : null}
      {points.map((point, index) => {
        if (point.value === null) return null;
        if (trend.presentation === "bars") {
          const valueY = y(point.value);
          const barTop = Math.min(zero, valueY);
          const height = Math.max(1.2, Math.abs(valueY - zero));
          const labelY = point.value < 0 ? Math.min(bottom + 11, valueY + 10) : Math.max(top - 5, valueY - 5);
          return (
            <g key={point.label}>
              <rect x={x(index) - barWidth / 2} y={barTop} width={barWidth} height={height}
                fill={index === lastObserved ? "var(--chart-current)" : "var(--chart-previous)"} rx={point.value < 0 ? 0 : 3} />
              {format(point.value).length <= 8 ? <text x={x(index)} y={labelY} textAnchor="middle" className="print-trend-value-label">{format(point.value)}</text> : null}
            </g>
          );
        }
        const previous = points[index - 1];
        return (
          <g key={point.label}>
            {previous?.value !== null && previous?.value !== undefined ? (
              <line x1={x(index - 1)} x2={x(index)} y1={y(previous.value)} y2={y(point.value)}
                stroke="var(--chart-current-outline)" strokeWidth="2.1" strokeLinecap="round" />
            ) : null}
            <circle cx={x(index)} cy={y(point.value)} r="3.5" fill="var(--chart-current)" stroke="var(--chart-current-outline)" strokeWidth="1.2" />
          </g>
        );
      })}
      {points.map((point, index) => (
        <text key={`period-${point.label}`} x={x(index)} y="137" textAnchor="middle" className="print-trend-axis-label">
          {point.tick}
        </text>
      ))}
    </svg>
  );
}

function PrintTrendPage({ page, pageNumber, totalPages, showLegendNote, showMissingPeriodNote }: {
  page: TrendPrintPage;
  pageNumber: number;
  totalPages: number;
  showLegendNote: boolean;
  showMissingPeriodNote: boolean;
}) {
  const first = page.trends[0];
  const periods = first?.points.map(({ label }) => label).filter(Boolean) ?? [];
  const leadGroup = page.group.kind === "lead";
  const missingPeriods = [...new Set(page.trends.flatMap((trend) =>
    trend.points
      .filter(({ missingPeriod }) => missingPeriod)
      .map(({ label }) => label.split(" — ")[0].trim()),
  ))];
  const missingPeriodNote = missingPeriods.length === 1
    ? `Mês fora do consolidado: ${missingPeriods[0]}; não representa zero.`
    : `Meses fora do consolidado: ${missingPeriods.join(", ")}; não representam zero.`;
  return (
    <section className="print-page print-trends-page">
      <header className="print-page-heading">
        <p className="print-overline">Evolução dos indicadores</p>
        <div className="mt-2 flex items-center gap-3">
          {leadGroup ? <UsersRound className="size-7 text-foreground" aria-hidden="true" /> : <PlatformIcon platform={page.group.slug} size={28} />}
          <h2>{page.group.name}</h2>
        </div>
      </header>
      <div className="print-trend-grid" data-trend-count={page.trends.length}>
        {page.trends.map((trend) => (
          <figure key={trend.key} className="print-trend-card">
            <figcaption className="print-trend-title">
              {leadGroup ? `${trend.platform} · ${trend.metric}` : trend.metric}
            </figcaption>
            <PrintTrendChart trend={trend} />
            <TrendValues trend={trend} compactGaps />
          </figure>
        ))}
      </div>
      {showLegendNote || (showMissingPeriodNote && missingPeriods.length > 0) ? (
        <p className="print-trend-footnote">
          {showLegendNote ? "Escalas independentes. Métrica não incluída, ausência de valor e zero são estados distintos." : null}
          {showMissingPeriodNote && missingPeriods.length > 0
            ? ` ${missingPeriodNote}`
            : null}
        </p>
      ) : null}
      <footer className="print-page-footer">
        <span>Novelo</span><span>{first?.platform ?? "Relatório consolidado"}</span>
        <span>{periods[0]} — {periods.at(-1)}</span><span>Página {pageNumber} de {totalPages}</span>
      </footer>
    </section>
  );
}

export function ConsolidatedTrends({
  periods,
  print = false,
  pageStart = 1,
  totalPages = 1,
}: {
  periods: ReportPeriod[];
  print?: boolean;
  pageStart?: number;
  totalPages?: number;
}) {
  const groups = groupTrends(periods);
  if (print) {
    const pages = trendPrintPages(periods);
    return pages.length ? <>{pages.map((page, index) => <PrintTrendPage key={page.key} page={page} pageNumber={pageStart + index} totalPages={totalPages} showLegendNote={index === 0} showMissingPeriodNote={index === 0} />)}</> : (
      <section className="print-page print-trends-page">
        <header className="print-page-heading"><p className="print-overline">Evolução dos indicadores</p><h2>Histórico comparativo</h2></header>
        <p className="mt-8 text-sm text-muted-foreground">Os relatórios incluídos não contêm valores históricos comparáveis.</p>
        <footer className="print-page-footer"><span>Novelo</span><span>Relatório consolidado</span><span>Página {pageStart} de {totalPages}</span></footer>
      </section>
    );
  }

  return (
    <section id="visao-geral-consolidada" className="surface-panel scroll-mt-28 space-y-5 p-5 sm:p-8">
      <header>
        <h2 className="font-heading text-2xl font-bold tracking-tight">Evolução por período</h2>
        <p className="mt-1 text-sm text-muted-foreground">Os gráficos têm escalas independentes. Meses ausentes, métricas não incluídas, valores não informados e zeros permanecem distintos.</p>
      </header>
      {groups.length ? (
        <div className="space-y-7">
          {groups.map((group) => (
            <section key={group.key} className="pt-5">
              <h3 className="mb-4 flex items-center gap-3 font-semibold">
                {group.kind === "lead" ? <UsersRound className="size-6 text-foreground" aria-hidden="true" /> : <PlatformIcon platform={group.slug} size={26} />}
                {group.name}
              </h3>
              <div className="grid gap-x-6 gap-y-4 lg:grid-cols-2">
                {group.trends.map((trend, index) => (
                  <figure
                    key={trend.key}
                    className={`report-avoid-break min-w-0 ${group.trends.length > 1 && group.trends.length % 2 === 1 && index === group.trends.length - 1 ? "lg:col-span-2 lg:w-1/2 lg:justify-self-center" : ""}`}
                  >
                    <figcaption className="mb-2 text-sm font-semibold">{group.kind === "lead" ? `${trend.platform} · ${trend.metric}` : trend.metric}</figcaption>
                    <TrendChart trend={trend} showMissingPeriodNote={false} />
                    <details className="mt-1 text-xs text-muted-foreground print:hidden">
                      <summary className="cursor-pointer focus-visible:outline-ring">Valores por mês</summary>
                      <TrendValues trend={trend} />
                    </details>
                  </figure>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : <p className="text-sm text-muted-foreground">Nenhuma métrica possui valores disponíveis nos períodos incluídos.</p>}
    </section>
  );
}
