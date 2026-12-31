import { UsersRound } from "lucide-react";

import { DeferredLeadSourcesChart } from "@/components/reports/dashboard/deferred-charts";
import { ComparisonIndicator } from "@/components/reports/comparison-indicator";
import { IconBox } from "@/components/shared/product-ui";
import { getReportSectionId } from "@/lib/reports/anchors";
import { formatComparisonValue, formatMetricValue } from "@/lib/reports/value-format";
import { leadCountRows, summarizeLeadCountRows } from "@/lib/reports/visualizations";
import type {
  ReportDashboardLeadSource,
  ReportDashboardLeadSourceGroup,
  ReportDashboardMetric,
} from "@/types/report-dashboard";

export function LeadSourcesSection({
  sources = [],
  groups,
  currentPeriodLabel,
  previousPeriodLabel,
  hasPreviousReport,
  idPrefix,
  print = false,
}: {
  sources?: ReportDashboardLeadSource[];
  groups?: ReportDashboardLeadSourceGroup[];
  currentPeriodLabel: string;
  previousPeriodLabel?: string;
  hasPreviousReport?: boolean;
  idPrefix?: string;
  print?: boolean;
}) {
  const effectiveGroups: ReportDashboardLeadSourceGroup[] =
    groups && groups.length > 0
      ? groups
      : sources.map((source) => ({
          id: source.id,
          name: source.name,
          slug: source.slug,
          metrics: [source],
        }));

  if (effectiveGroups.length === 0) return null;

  const countSummary = summarizeLeadCountRows(effectiveGroups);
  const countRows = leadCountRows(effectiveGroups);
  const chartPreviousPeriodLabel = hasPreviousReport === false ? "" : previousPeriodLabel ?? "";
  const titleId = getReportSectionId("leads-por-origem-title", idPrefix);
  const hasMetrics = effectiveGroups.some(({ metrics }) => metrics.length > 0);

  return (
    <section
      id={print ? undefined : getReportSectionId("origens-leads", idPrefix)}
      className={print ? "print-lead-sources" : "surface-panel report-section scroll-mt-28 p-4 sm:p-6 lg:p-8"}
      aria-labelledby={titleId}
    >
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <IconBox icon={UsersRound} tone="lime" />
          <h2 id={titleId} className="font-heading text-2xl font-bold tracking-tight">
            Leads por origem
          </h2>
        </div>
        <div className="sm:text-right">
          {countSummary.currentTotal !== null ? (
            <>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Registros de leads</p>
              <p className="text-2xl font-bold tabular-nums text-foreground">
                {formatMetricValue(countSummary.currentTotal, "integer", 0)}
              </p>
            </>
          ) : null}
          <p className="text-xs text-muted-foreground">Total por origem; sem deduplicação entre origens.</p>
        </div>
      </header>

      {countRows.length > 0 ? (
        <div className="mt-4">
          <DeferredLeadSourcesChart
            sources={countRows}
            currentPeriodLabel={currentPeriodLabel}
            previousPeriodLabel={chartPreviousPeriodLabel}
            distributionTotal={countSummary.distributionAvailable ? countSummary.currentTotal : null}
          />
        </div>
      ) : null}

      {hasMetrics ? (
      <div className="mt-4 overflow-x-auto [contain:paint]">
        <table className="w-full min-w-[38rem] border-separate border-spacing-y-1 text-sm">
          <caption className="sr-only">
            Valores atuais, anteriores e variações das métricas de cada origem de leads.
          </caption>
          <thead className="text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="pb-1.5 pr-4">Origem / indicador</th>
              <th scope="col" className="px-3 pb-1.5 text-right">
                <span className="block">Anterior</span>
                <span className="mt-0.5 block text-[10px] font-normal normal-case tracking-normal">
                  {hasPreviousReport === false ? "Sem histórico" : previousPeriodLabel || "Período anterior"}
                </span>
              </th>
              <th scope="col" className="px-3 pb-1.5 text-right">
                <span className="block">Atual</span>
                <span className="mt-0.5 block text-[10px] font-normal normal-case tracking-normal">{currentPeriodLabel}</span>
              </th>
              <th scope="col" className="pb-1.5 pl-3 text-right">Variação</th>
            </tr>
          </thead>
          {effectiveGroups.map((group) => (
            group.metrics.length > 0 ? (
            <tbody key={group.id}>
              {group.metrics.length > 1 ? (
                <tr>
                  <th colSpan={4} scope="rowgroup" className="pt-3 pb-0.5 text-left text-xs font-semibold text-muted-foreground">
                    {group.name}
                  </th>
                </tr>
              ) : null}
              {group.metrics.map((metric: ReportDashboardMetric) => {
                const normalizedMetricName = metric.name.trim().toLocaleLowerCase("pt-BR");
                const normalizedGroupName = group.name.trim().toLocaleLowerCase("pt-BR");
                const showMetricName = group.metrics.length > 1 || (
                  metric.slug !== "leads" && normalizedMetricName !== normalizedGroupName
                );
                const previousValue = hasPreviousReport === false
                  ? "Sem histórico"
                  : metric.previousValue === null
                    ? "Não informado"
                    : formatMetricValue(metric.previousValue, metric.valueType, metric.decimalPlaces);
                const currentValue = metric.currentValue === null
                  ? "Não informado"
                  : formatMetricValue(metric.currentValue, metric.valueType, metric.decimalPlaces);

                return (
                  <tr key={metric.id} className="align-middle">
                    <th scope="row" className="max-w-[24rem] py-2 pr-4 text-left font-medium text-foreground">
                      {group.metrics.length > 1 ? metric.name : group.name}
                      {showMetricName && group.metrics.length === 1 ? (
                        <span className="ml-2 text-xs font-normal text-muted-foreground">· {metric.name}</span>
                      ) : null}
                    </th>
                    <td className="px-3 py-2 text-right tabular-nums text-muted-foreground">{previousValue}</td>
                    <td className="px-3 py-2 text-right font-semibold tabular-nums text-foreground">{currentValue}</td>
                    <td className="py-2 pl-3 text-right">
                      {metric.comparison.state === "no_previous" ? (
                        <span className="text-sm text-muted-foreground" aria-label="Sem histórico comparável" title="Sem histórico comparável">—</span>
                      ) : (
                        <ComparisonIndicator
                          state={metric.comparison.state}
                          variation={metric.comparison.variation ?? undefined}
                          value={formatComparisonValue(metric.comparison, metric.valueType, metric.decimalPlaces)}
                          variant="compact"
                        />
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            ) : null
          ))}
        </table>
      </div>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">Nenhuma origem possui métricas disponíveis neste período.</p>
      )}
    </section>
  );
}
