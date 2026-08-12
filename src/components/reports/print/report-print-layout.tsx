import { BarChart3, CalendarDays, CheckCircle2, CircleMinus, TrendingDown, TrendingUp } from "lucide-react";
import type { CSSProperties } from "react";

import { ClientLogo } from "@/components/clients/client-logo";
import { Brand } from "@/components/shared/brand";
import { PlatformIcon } from "@/components/shared/platform-icon";
import { formatComparisonValue, formatMetricValue } from "@/lib/reports/value-format";
import {
  chunkPrintItems,
  getPrintBarWidth,
  getPrintMetricColumns,
} from "@/lib/reports/print-layout";
import { cn } from "@/lib/utils";
import { reportStatusLabels } from "@/lib/reports/format";
import type {
  ReportDashboardData,
  ReportDashboardLeadSourceGroup,
  ReportDashboardMetric,
  ReportDashboardPlatform,
} from "@/types/report-dashboard";

const comparisonLabels = {
  positive: "Resultado positivo",
  negative: "Resultado negativo",
  neutral: "Variação neutra",
  no_change: "Sem variação",
  no_previous: "Sem histórico anterior",
  not_filled: "Não preenchido",
} as const;

function printSectionHint(platform: ReportDashboardPlatform) {
  if (platform.slug === "google-analytics") return "Aquisição, audiência e comportamento";
  if (platform.slug === "google-meu-negocio") return "Presença local e ações de intenção";
  if (platform.category === "paid_media") return "Investimento, eficiência e conversões";
  return "Indicadores do período e comparação mensal";
}

function PrintFooter({ data, page }: { data: ReportDashboardData; page: number }) {
  return (
    <footer className="print-page-footer">
      <span>Novelo</span>
      <span>{data.client.name}</span>
      <span>{data.report.periodLabel}</span>
      <span>Página {page}</span>
    </footer>
  );
}

function PrintMetricCard({ metric }: { metric: ReportDashboardMetric }) {
  const currentLabel = metric.currentValue === null
    ? "Não preenchido"
    : formatMetricValue(metric.currentValue, metric.valueType, metric.decimalPlaces);
  const previousLabel = metric.previousValue === null
    ? "Sem histórico"
    : formatMetricValue(metric.previousValue, metric.valueType, metric.decimalPlaces);
  const variationLabel = metric.comparison.state === "no_previous"
    ? "Sem histórico"
    : formatComparisonValue(metric.comparison, metric.valueType, metric.decimalPlaces);

  return (
    <article className="print-kpi-card">
      <div className="flex items-start justify-between gap-3">
        <p className="print-kpi-name">{metric.name}</p>
        <span className={cn("print-state-dot", `print-state-${metric.comparison.state}`)} aria-label={comparisonLabels[metric.comparison.state]} />
      </div>
      <p className={cn("print-kpi-value", metric.currentValue === null && "print-kpi-empty")}>{currentLabel}</p>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2 border-t border-black/[0.07] pt-2">
        <div className="min-w-0">
          <p className="print-kpi-caption">Anterior</p>
          <p className="truncate text-[8.5pt] font-medium text-slate-700">{previousLabel}</p>
        </div>
        <div className={cn("print-kpi-variation", `print-variation-${metric.comparison.state}`)}>
          {variationLabel}
        </div>
      </div>
    </article>
  );
}

function PrintComparisonCard({ metric, data }: { metric: ReportDashboardMetric; data: ReportDashboardData }) {
  const maximum = Math.max(metric.currentValue ?? 0, metric.previousValue ?? 0, 1);
  const current = metric.currentValue === null
    ? "—"
    : formatMetricValue(metric.currentValue, metric.valueType, metric.decimalPlaces);
  const previous = metric.previousValue === null
    ? "—"
    : formatMetricValue(metric.previousValue, metric.valueType, metric.decimalPlaces);

  return (
    <article className="print-comparison-card">
      <p className="truncate text-[8.5pt] font-semibold text-slate-800">{metric.name}</p>
      <div className="mt-3 space-y-2">
        <div className="grid grid-cols-[34mm_1fr_auto] items-center gap-2 text-[7.5pt] text-slate-500">
          <span>{data.report.previousPeriodLabel}</span>
          <span className="print-comparison-track"><span className="print-comparison-bar print-comparison-previous" style={{ width: `${getPrintBarWidth(metric.previousValue, maximum)}%` }} /></span>
          <strong className="font-medium text-slate-700">{previous}</strong>
        </div>
        <div className="grid grid-cols-[34mm_1fr_auto] items-center gap-2 text-[7.5pt] text-slate-500">
          <span>{data.report.periodLabel}</span>
          <span className="print-comparison-track"><span className="print-comparison-bar print-comparison-current" style={{ width: `${getPrintBarWidth(metric.currentValue, maximum)}%` }} /></span>
          <strong className="font-medium text-slate-700">{current}</strong>
        </div>
      </div>
    </article>
  );
}

function PrintPlatformPage({
  data,
  platform,
  metrics,
  continuation,
  page,
}: {
  data: ReportDashboardData;
  platform: ReportDashboardPlatform;
  metrics: ReportDashboardMetric[];
  continuation: boolean;
  page: number;
}) {
  const chartMetrics = metrics
    .filter((metric) => metric.currentValue !== null && metric.previousValue !== null)
    .slice(0, 4);

  return (
    <section className="print-page print-platform-page">
      <header className="print-platform-header">
        <div className="flex items-center gap-4">
          <span className="print-platform-icon"><PlatformIcon platform={platform.slug} size={27} /></span>
          <div>
            <p className="print-overline">{continuation ? "Módulo de performance · continuação" : "Módulo de performance"}</p>
            <h2>{platform.name}</h2>
            <p>{printSectionHint(platform)}</p>
          </div>
        </div>
        <span className="print-count-badge">{platform.metrics.length} {platform.metrics.length === 1 ? "métrica" : "métricas"}</span>
      </header>

      <div className="print-metric-grid" style={{ gridTemplateColumns: `repeat(${getPrintMetricColumns(metrics.length)}, minmax(0, 1fr))` }}>
        {metrics.map((metric) => <PrintMetricCard key={metric.id} metric={metric} />)}
      </div>

      {chartMetrics.length > 0 ? (
        <section className="print-comparison-section">
          <div className="flex items-center gap-2">
            <BarChart3 className="size-4 text-primary" aria-hidden="true" />
            <div>
              <p className="print-overline">Comparação com o mês anterior</p>
              <h3>Leitura rápida dos principais indicadores</h3>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {chartMetrics.map((metric) => <PrintComparisonCard key={metric.id} metric={metric} data={data} />)}
          </div>
        </section>
      ) : null}
      <PrintFooter data={data} page={page} />
    </section>
  );
}

function PrintCover({ data }: { data: ReportDashboardData }) {
  return (
    <section className="print-page print-cover">
      <div className="print-cover-orb print-cover-orb-large" aria-hidden="true" />
      <div className="print-cover-orb print-cover-orb-small" aria-hidden="true" />
      <div className="relative flex h-full flex-col justify-between">
        <Brand sidebar className="print-brand" />
        <div className="grid grid-cols-[1.1fr_0.9fr] items-end gap-12">
          <div>
            <div className="flex items-center gap-5">
              <ClientLogo name={data.client.name} url={data.client.logoUrl} className="size-24 border-white/20 bg-white shadow-none" />
              <div>
                <p className="print-cover-overline">Cliente</p>
                <p className="mt-1 text-[16pt] font-semibold text-white">{data.client.name}</p>
              </div>
            </div>
            <h1 className="font-heading mt-12 text-[34pt] font-bold leading-[0.98] tracking-[-0.06em] text-white">
              Relatório mensal<br />de marketing
            </h1>
            <div className="mt-7 flex items-center gap-3 text-[11pt] text-white/70">
              <span className="h-1.5 w-12 rounded-full bg-novelo-lilac" />
              {data.report.periodLabel}
            </div>
          </div>
          <dl className="space-y-4">
            <div className="print-cover-detail">
              <dt><CalendarDays className="size-4" aria-hidden="true" />Período apresentado</dt>
              <dd>{data.report.periodLabel}</dd>
            </div>
            <div className="print-cover-detail">
              <dt><CheckCircle2 className="size-4" aria-hidden="true" />Referência comparativa</dt>
              <dd>{data.report.previousReportExists ? data.report.previousPeriodLabel : "Primeiro período registrado"}</dd>
            </div>
            <div className="print-cover-status">{reportStatusLabels[data.report.status]}</div>
          </dl>
        </div>
        <p className="text-[8pt] tracking-wide text-white/45">Novelo · Relatório confidencial</p>
      </div>
    </section>
  );
}

function PrintExecutiveSummary({
  data,
  page,
  periodHeading,
}: {
  data: ReportDashboardData;
  page: number;
  periodHeading?: string;
}) {
  const comparableTotal = data.overview.positiveCount + data.overview.negativeCount + data.overview.neutralCount;
  const distribution = [
    { label: "Positivos", value: data.overview.positiveCount, Icon: TrendingUp, tone: "positive" },
    { label: "Negativos", value: data.overview.negativeCount, Icon: TrendingDown, tone: "negative" },
    { label: "Neutros ou estáveis", value: data.overview.neutralCount, Icon: CircleMinus, tone: "neutral" },
  ];

  return (
    <section className="print-page">
      <header
        className={cn(
          "print-page-heading",
          periodHeading && "consolidated-print-period-heading",
        )}
      >
        <p className="print-overline">
          {periodHeading ? "Período" : "Resumo executivo"}
        </p>
        {periodHeading ? <span className="consolidated-print-period-rule" aria-hidden="true" /> : null}
        {periodHeading ? <h2>{periodHeading}</h2> : <h2>Visão geral do período</h2>}
        <p>Leitura consolidada dos indicadores disponíveis em {data.report.periodLabel}.</p>
      </header>
      <div className="mt-8 grid grid-cols-[1.25fr_0.75fr] gap-5">
        <article className="print-overview-main">
          <p className="print-overline text-white/55">Distribuição de performance</p>
          <p className="mt-3 text-[24pt] font-semibold text-white">{comparableTotal} indicadores comparáveis</p>
          <div className="mt-8 flex h-4 overflow-hidden rounded-full bg-white/15">
            {distribution.map((item) => <span key={item.label} className={`print-distribution-${item.tone}`} style={{ width: `${comparableTotal ? (item.value / comparableTotal) * 100 : 0}%` }} />)}
          </div>
          <div className="mt-8 grid grid-cols-3 gap-3">
            {distribution.map(({ Icon, label, value }) => (
              <div key={label} className="rounded-xl bg-white/[0.09] p-4 text-white">
                <Icon className="size-4 text-novelo-lilac" aria-hidden="true" />
                <p className="mt-4 text-[20pt] font-semibold">{value}</p>
                <p className="mt-1 text-[8pt] text-white/65">{label}</p>
              </div>
            ))}
          </div>
        </article>
        <div className="grid gap-4">
          <article className="print-summary-stat"><p>Plataformas analisadas</p><strong>{data.overview.platformCount}</strong><span>módulos no relatório</span></article>
          <article className="print-summary-stat"><p>Métricas preenchidas</p><strong>{data.overview.metricFilled}</strong><span>de {data.overview.metricTotal} indicadores</span></article>
          <article className="print-summary-stat"><p>Sem histórico anterior</p><strong>{data.overview.noPreviousCount}</strong><span>métricas com primeira leitura</span></article>
        </div>
      </div>
      <PrintFooter data={data} page={page} />
    </section>
  );
}

function PrintLeadGroupPage({
  data,
  group,
  metrics,
  continuation,
  page,
}: {
  data: ReportDashboardData;
  group: ReportDashboardLeadSourceGroup;
  metrics: ReportDashboardMetric[];
  continuation: boolean;
  page: number;
}) {
  const chartMetrics = metrics
    .filter((metric) => metric.currentValue !== null && metric.previousValue !== null)
    .slice(0, 4);

  return (
    <section className="print-page print-platform-page">
      <header className="print-platform-header">
        <div className="flex items-center gap-4">
          <span className="print-platform-icon">
            <PlatformIcon platform={group.slug} size={27} />
          </span>
          <div>
            <p className="print-overline">
              {continuation
                ? "Módulo de performance · continuação"
                : "Módulo de performance"}
            </p>
            <h2>{group.name}</h2>
            <p>Indicadores do período e comparação mensal</p>
          </div>
        </div>
        <span className="print-count-badge">
          {group.metrics.length} {group.metrics.length === 1 ? "métrica" : "métricas"}
        </span>
      </header>

      <div
        className="print-metric-grid"
        style={{
          gridTemplateColumns: `repeat(${getPrintMetricColumns(metrics.length)}, minmax(0, 1fr))`,
        }}
      >
        {metrics.map((metric) => (
          <PrintMetricCard key={metric.id} metric={metric} />
        ))}
      </div>

      {chartMetrics.length > 0 ? (
        <section className="print-comparison-section">
          <div className="flex items-center gap-2">
            <BarChart3 className="size-4 text-primary" aria-hidden="true" />
            <div>
              <p className="print-overline">Comparação com o mês anterior</p>
              <h3>Leitura rápida dos principais indicadores</h3>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            {chartMetrics.map((metric) => (
              <PrintComparisonCard key={metric.id} metric={metric} data={data} />
            ))}
          </div>
        </section>
      ) : null}
      <PrintFooter data={data} page={page} />
    </section>
  );
}

export function ReportPrintLayout({
  data,
  showCover = true,
  periodHeading,
}: {
  data: ReportDashboardData;
  showCover?: boolean;
  periodHeading?: string;
}) {
  const platformPages = data.platforms.flatMap((platform) =>
    chunkPrintItems(platform.metrics).map((metrics, index) => ({
      platform,
      metrics,
      continuation: index > 0,
    })),
  );

  const effectiveLeadGroups: ReportDashboardLeadSourceGroup[] =
    data.leadSourceGroups && data.leadSourceGroups.length > 0
      ? data.leadSourceGroups
      : data.leadSources.map((source) => ({
          id: source.id,
          name: source.name,
          slug: source.slug,
          metrics: [
            {
              id: source.id,
              name: source.name,
              slug: source.slug,
              valueType: source.valueType,
              performanceDirection: source.performanceDirection,
              comparisonMode: source.comparisonMode,
              decimalPlaces: source.decimalPlaces,
              currentValue: source.currentValue,
              previousValue: source.previousValue,
              comparison: source.comparison,
            },
          ],
        }));

  const leadGroupPages = effectiveLeadGroups.flatMap((group) =>
    chunkPrintItems(group.metrics).map((metrics, index) => ({
      group,
      metrics,
      continuation: index > 0,
    })),
  );

  return (
    <article
      className="print-document public-report-light"
      style={
        data.client.accentColor
          ? ({ "--report-accent": data.client.accentColor } as CSSProperties)
          : undefined
      }
    >
      {showCover ? <PrintCover data={data} /> : null}
      <PrintExecutiveSummary data={data} page={2} periodHeading={periodHeading} />
      {platformPages.map((entry, index) => (
        <PrintPlatformPage
          key={`${entry.platform.id}-${entry.metrics[0]?.id ?? "empty"}`}
          data={data}
          platform={entry.platform}
          metrics={entry.metrics}
          continuation={entry.continuation}
          page={index + 3}
        />
      ))}
      {leadGroupPages.map((entry, index) => (
        <PrintLeadGroupPage
          key={`${entry.group.id}-${entry.metrics[0]?.id ?? "empty"}`}
          data={data}
          group={entry.group}
          metrics={entry.metrics}
          continuation={entry.continuation}
          page={platformPages.length + index + 3}
        />
      ))}
    </article>
  );
}
