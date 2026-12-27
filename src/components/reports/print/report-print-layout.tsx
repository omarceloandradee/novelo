import { BarChart3, CalendarDays, CheckCircle2 } from "lucide-react";

import { LeadSourcesSection } from "@/components/reports/dashboard/lead-sources-section";
import { ResultsDistribution } from "@/components/reports/dashboard/results-distribution";
import { ClientLogo } from "@/components/clients/client-logo";
import { displayReportAccent } from "@/components/reports/report-accent";
import { ComparisonIndicator } from "@/components/reports/comparison-indicator";
import { Brand } from "@/components/shared/brand";
import { PlatformIcon } from "@/components/shared/platform-icon";
import { formatComparisonValue, formatMetricValue } from "@/lib/reports/value-format";
import {
  chunkPrintItems,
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

function printVariationLabel(metric: Pick<ReportDashboardMetric, "comparison" | "valueType" | "decimalPlaces">) {
  if (metric.comparison.state === "no_previous") return "—";
  return formatComparisonValue(metric.comparison, metric.valueType, metric.decimalPlaces);
}

function PrintFooter({ data, page, totalPages }: { data: ReportDashboardData; page: number; totalPages: number }) {
  return (
    <footer className="print-page-footer">
      <span>Novelo</span>
      <span>{data.client.name}</span>
      <span>{data.report.periodLabel}</span>
      <span>Página {page} de {totalPages}</span>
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
  const variationLabel = printVariationLabel(metric);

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
          <p className="truncate text-[8.5pt] font-medium text-muted-foreground">{previousLabel}</p>
        </div>
        <div className={cn("print-kpi-variation", `print-variation-${metric.comparison.state}`)}>
          {variationLabel}
        </div>
      </div>
    </article>
  );
}

function PrintComparisonCard({ metric, data }: { metric: ReportDashboardMetric; data: ReportDashboardData }) {
  const minimum = Math.min(metric.currentValue ?? 0, metric.previousValue ?? 0, 0);
  const maximum = Math.max(metric.currentValue ?? 0, metric.previousValue ?? 0, 0);
  const span = maximum - minimum || 1;
  const zero = (-minimum / span) * 100;
  const barStyle = (value: number | null) => ({
    left: `${zero + (Math.min(value ?? 0, 0) / span) * 100}%`,
    width: `${(Math.abs(value ?? 0) / span) * 100}%`,
  });
  const current = metric.currentValue === null
    ? "—"
    : formatMetricValue(metric.currentValue, metric.valueType, metric.decimalPlaces);
  const previous = metric.previousValue === null
    ? "—"
    : formatMetricValue(metric.previousValue, metric.valueType, metric.decimalPlaces);

  return (
    <article className="print-comparison-card">
      <p className="truncate text-[8.5pt] font-semibold text-foreground">{metric.name}</p>
      <div className="mt-3 space-y-2">
        <div className="grid grid-cols-[34mm_1fr_22mm] items-center gap-2 text-[7.5pt] text-muted-foreground">
          <span>{data.report.previousPeriodLabel}</span>
          <span className="print-comparison-track relative"><span className="print-comparison-zero" style={{ left: `${zero}%` }} /><span className="print-comparison-bar print-comparison-previous absolute" style={barStyle(metric.previousValue)} /></span>
          <strong className="text-right font-medium tabular-nums text-muted-foreground">{previous}</strong>
        </div>
        <div className="grid grid-cols-[34mm_1fr_22mm] items-center gap-2 text-[7.5pt] text-muted-foreground">
          <span>{data.report.periodLabel}</span>
          <span className="print-comparison-track relative"><span className="print-comparison-zero" style={{ left: `${zero}%` }} /><span className="print-comparison-bar print-comparison-current absolute" style={barStyle(metric.currentValue)} /></span>
          <strong className="text-right font-medium tabular-nums text-muted-foreground">{current}</strong>
        </div>
      </div>
    </article>
  );
}

function PrintPlatformPage({
  data,
  platform,
  metrics,
  unfilledMetrics,
  continuation,
  page,
  totalPages,
}: {
  data: ReportDashboardData;
  platform: ReportDashboardPlatform;
  metrics: ReportDashboardMetric[];
  unfilledMetrics: ReportDashboardMetric[];
  continuation: boolean;
  page: number;
  totalPages: number;
}) {
  const filledMetrics = metrics;
  const chartMetrics = filledMetrics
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

      {filledMetrics.length ? (
        <div className="print-metric-grid" style={{ gridTemplateColumns: `repeat(${getPrintMetricColumns(filledMetrics.length)}, minmax(0, 1fr))` }}>
          {filledMetrics.map((metric) => <PrintMetricCard key={metric.id} metric={metric} />)}
        </div>
      ) : <p className="mt-4 text-sm text-muted-foreground">Nenhuma métrica preenchida neste período.</p>}
      {unfilledMetrics.length ? (
        <details className="print-unfilled-metrics" open>
          <summary>{unfilledMetrics.length} métricas não informadas</summary>
          <p>{unfilledMetrics.map(({ name }) => name).join(" · ")}</p>
        </details>
      ) : null}

      {chartMetrics.length > 0 ? (
        <section className="print-comparison-section">
          <div className="flex items-center gap-2">
            <BarChart3 className="size-4 text-foreground" aria-hidden="true" />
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
      <PrintFooter data={data} page={page} totalPages={totalPages} />
    </section>
  );
}

function PrintCover({ data, totalPages }: { data: ReportDashboardData; totalPages: number }) {
  return (
    <section className="print-page print-cover">
      <div className="relative flex h-full flex-col justify-between">
        <Brand className="print-brand" />
        <div className="grid grid-cols-[1.1fr_0.9fr] items-end gap-12">
          <div>
            <div className="flex items-center gap-5">
              <ClientLogo
                name={data.client.name}
                url={data.client.logoUrl}
                className="size-24 shadow-none"
                framed
                accentColor={displayReportAccent(data.client.accentColor)}
              />
              <div>
                <p className="print-cover-overline">Cliente</p>
                <p className="mt-1 text-[16pt] font-semibold text-foreground">{data.client.name}</p>
              </div>
            </div>
            <h1 className="font-heading mt-12 text-[34pt] font-bold leading-[0.98] tracking-[-0.06em] text-foreground">
              Relatório mensal<br />de marketing
            </h1>
            <div className="mt-7 flex items-center gap-3 text-[11pt] text-muted-foreground">
              <span className="h-1.5 w-12 rounded-full bg-primary" aria-hidden="true" />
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
            <div className={cn("print-cover-status", data.report.status === "published" && "print-cover-status--published")}>
              {reportStatusLabels[data.report.status]}
            </div>
          </dl>
        </div>
        <p className="text-[8pt] tracking-wide text-muted-foreground">Novelo · Relatório confidencial</p>
      </div>
      <PrintFooter data={data} page={1} totalPages={totalPages} />
    </section>
  );
}

function PrintExecutiveSummary({
  data,
  page,
  totalPages,
  periodHeading,
}: {
  data: ReportDashboardData;
  page: number;
  totalPages: number;
  periodHeading?: string;
}) {
  const hasComparableResults = data.overview.positiveCount
    + data.overview.negativeCount
    + data.overview.neutralCount > 0;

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
      <div className={cn("mt-8 grid gap-5", hasComparableResults ? "grid-cols-[1.25fr_0.75fr]" : "grid-cols-1")}>
        {hasComparableResults ? (
          <article className="print-overview-main">
            <p className="print-overline">Distribuição de performance</p>
            <div className="mt-4"><ResultsDistribution data={data} /></div>
          </article>
        ) : (
          <aside className="print-overview-empty">
            <strong>Sem comparativo anterior</strong>
            <span>Este é o primeiro período registrado. Os indicadores abaixo apresentam os valores informados sem variação histórica.</span>
          </aside>
        )}
        <div className={cn("grid gap-4", !hasComparableResults && "grid-cols-3")}>
          <article className="print-summary-stat"><p>Plataformas analisadas</p><strong>{data.overview.platformCount}</strong><span>módulos no relatório</span></article>
          <article className="print-summary-stat"><p>Métricas preenchidas</p><strong>{data.overview.metricFilled}</strong><span>de {data.overview.metricTotal} indicadores</span></article>
          <article className="print-summary-stat"><p>Sem histórico anterior</p><strong>{data.overview.noPreviousCount}</strong><span>métricas com primeira leitura</span></article>
        </div>
      </div>
      <PrintFooter data={data} page={page} totalPages={totalPages} />
    </section>
  );
}

function PrintLeadSourcesPage({ data, page, totalPages }: {
  data: ReportDashboardData;
  page: number;
  totalPages: number;
}) {
  return (
    <section className="print-page print-lead-sources-page">
      <header className="print-page-heading">
        <p className="print-overline">Módulo de aquisição</p>
        <h2>Leads por origem</h2>
        <p>Registros informados por origem em {data.report.periodLabel}.</p>
      </header>
      <div className="mt-5">
        <LeadSourcesSection
          sources={data.leadSources}
          groups={data.leadSourceGroups}
          currentPeriodLabel={data.report.periodLabel}
          previousPeriodLabel={data.report.previousPeriodLabel}
          hasPreviousReport={data.report.previousReportExists}
          print
        />
      </div>
      <PrintFooter data={data} page={page} totalPages={totalPages} />
    </section>
  );
}

function PrintPlatformSummary({ platform }: { platform: ReportDashboardPlatform }) {
  const filled = platform.metrics.filter(({ currentValue }) => currentValue !== null);
  const unfilled = platform.metrics.filter(({ currentValue }) => currentValue === null);
  return (
    <section className="print-period-platform">
      <header className="print-period-platform-heading">
        <PlatformIcon platform={platform.slug} size={21} />
        <h3>{platform.name}</h3>
        <span>{filled.length}/{platform.metrics.length} preenchidas</span>
      </header>
      {filled.length ? (
        <table className="print-period-metric-table">
          <thead><tr><th>Métrica</th><th>Atual</th><th>Anterior</th><th>Variação</th></tr></thead>
          <tbody>
            {filled.map((metric) => (
              <tr key={metric.id}>
                <th scope="row">{metric.name}</th>
                <td>{formatMetricValue(metric.currentValue, metric.valueType, metric.decimalPlaces)}</td>
                <td>{metric.previousValue === null ? "—" : formatMetricValue(metric.previousValue, metric.valueType, metric.decimalPlaces)}</td>
                <td>
                  <ComparisonIndicator
                    state={metric.comparison.state}
                    variation={metric.comparison.variation ?? undefined}
                    value={printVariationLabel(metric)}
                    variant="compact"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="text-xs text-muted-foreground">Nenhuma métrica informada neste período.</p>}
      {unfilled.length ? (
        <p className="print-period-unfilled">
          <strong>{unfilled.length} não informadas:</strong> {unfilled.map(({ name }) => name).join(" · ")}
        </p>
      ) : null}
    </section>
  );
}

export function ConsolidatedPeriodPrintPage({
  data,
  platforms,
  includeLeadSummary = false,
  page,
  totalPages,
}: {
  data: ReportDashboardData;
  platforms: ReportDashboardPlatform[];
  includeLeadSummary?: boolean;
  page: number;
  totalPages: number;
}) {
  return (
    <section className="print-page print-period-details-page">
      <header className="print-period-details-heading">
        <div>
          <p className="print-overline">Detalhamento do período</p>
          <h2>{data.report.periodLabel}</h2>
          <p>{data.client.name} · {reportStatusLabels[data.report.status]}</p>
        </div>
        <dl>
          <dt>Referência comparativa</dt>
          <dd>{data.report.previousReportExists ? data.report.previousPeriodLabel : "Sem relatório anterior"}</dd>
        </dl>
      </header>
      <div className="print-period-overview">
        <span>{data.overview.platformCount} plataformas</span>
        <span>{data.overview.metricFilled} de {data.overview.metricTotal} métricas preenchidas</span>
        <span>{data.overview.positiveCount} positivas · {data.overview.negativeCount} negativas · {data.overview.neutralCount} neutras</span>
      </div>
      {platforms.length ? (
        <div className="print-period-platform-grid">
          {platforms.map((platform) => <PrintPlatformSummary key={platform.id} platform={platform} />)}
        </div>
      ) : null}
      {includeLeadSummary ? <ConsolidatedPeriodLeadSummary data={data} /> : null}
      {!platforms.length && !data.leadSourceGroups.length ? (
        <p className="mt-8 text-sm text-muted-foreground">Não há plataformas ou origens configuradas para este período.</p>
      ) : null}
      <PrintFooter data={data} page={page} totalPages={totalPages} />
    </section>
  );
}

function ConsolidatedPeriodLeadSummary({ data }: { data: ReportDashboardData }) {
  if (!data.leadSourceGroups.length) return null;

  return (
    <section className="print-period-leads-inline" aria-label="Leads por origem">
      <header>
        <h3>Leads por origem</h3>
        <p>Valores registrados por origem; não representam leads únicos deduplicados.</p>
      </header>
      <table className="print-period-metric-table print-period-lead-table">
        <thead>
          <tr>
            <th scope="col">Origem e indicador</th>
            <th scope="col">Atual</th>
            <th scope="col">Anterior</th>
            <th scope="col">Variação</th>
          </tr>
        </thead>
        {data.leadSourceGroups.map((group) => (
          <tbody key={group.id}>
            {group.metrics.map((metric) => (
              <tr key={metric.id}>
                <th scope="row">
                  {group.name}{metric.name && metric.name !== group.name ? ` · ${metric.name}` : ""}
                </th>
                <td>
                  {metric.currentValue === null
                    ? "Não informado"
                    : formatMetricValue(metric.currentValue, metric.valueType, metric.decimalPlaces)}
                </td>
                <td>
                  {metric.previousValue === null
                    ? data.report.previousReportExists ? "Não informado" : "Sem histórico"
                    : formatMetricValue(metric.previousValue, metric.valueType, metric.decimalPlaces)}
                </td>
                <td>
                  <ComparisonIndicator
                    state={metric.comparison.state}
                    variation={metric.comparison.variation ?? undefined}
                    value={printVariationLabel(metric)}
                    variant="compact"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </section>
  );
}

export function ConsolidatedPeriodLeadsPrintPage({
  data,
  page,
  totalPages,
}: {
  data: ReportDashboardData;
  page: number;
  totalPages: number;
}) {
  if (!data.leadSourceGroups.length) return null;

  return (
    <section className="print-page print-period-leads-page">
      <header className="print-page-heading">
        <p className="print-overline">Detalhamento do período</p>
        <h2>{data.report.periodLabel}</h2>
        <p>{data.client.name} · Leads por origem</p>
      </header>
      <div className="mt-5">
        <LeadSourcesSection
          sources={data.leadSources}
          groups={data.leadSourceGroups}
          currentPeriodLabel={data.report.periodLabel}
          previousPeriodLabel={data.report.previousPeriodLabel}
          hasPreviousReport={data.report.previousReportExists}
          print
        />
      </div>
      <PrintFooter data={data} page={page} totalPages={totalPages} />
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
  const platformPages = data.platforms.flatMap((platform) => {
    const filledMetrics = platform.metrics.filter(({ currentValue }) => currentValue !== null);
    const chunks = filledMetrics.length ? chunkPrintItems(filledMetrics) : [[]];
    return chunks.map((metrics, index) => ({
      platform,
      metrics,
      unfilledMetrics: index === chunks.length - 1
        ? platform.metrics.filter(({ currentValue }) => currentValue === null)
        : [],
      continuation: index > 0,
    }));
  });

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

  const hasLeadSourcesPage = effectiveLeadGroups.length > 0;
  // Pair only small, non-comparative modules: the tabular print layout has
  // enough room for both without squeezing charts or hiding metric names.
  const canPairPlatforms = !data.report.previousReportExists
    && platformPages.length === 2
    && platformPages.every((entry) => !entry.continuation
      && entry.metrics.length <= 4
      && entry.unfilledMetrics.map(({ name }) => name).join(" · ").length <= 160);
  const platformPageCount = canPairPlatforms ? 1 : platformPages.length;
  const totalPages = (showCover ? 1 : 0) + 1 + platformPageCount + (hasLeadSourcesPage ? 1 : 0);
  const firstContentPage = (showCover ? 1 : 0) + 2;
  return (
    <article className="print-document public-report-light">
      {showCover ? <PrintCover data={data} totalPages={totalPages} /> : null}
      <PrintExecutiveSummary data={data} page={showCover ? 2 : 1} totalPages={totalPages} periodHeading={periodHeading} />
      {canPairPlatforms ? (
        <ConsolidatedPeriodPrintPage data={data} platforms={data.platforms} page={firstContentPage} totalPages={totalPages} />
      ) : platformPages.map((entry, index) => (
        <PrintPlatformPage
          key={`${entry.platform.id}-${entry.metrics[0]?.id ?? "empty"}`}
          data={data}
          platform={entry.platform}
          metrics={entry.metrics}
          unfilledMetrics={entry.unfilledMetrics}
          continuation={entry.continuation}
          page={firstContentPage + index}
          totalPages={totalPages}
        />
      ))}
      {hasLeadSourcesPage ? <PrintLeadSourcesPage data={data} page={firstContentPage + platformPageCount} totalPages={totalPages} /> : null}
    </article>
  );
}
