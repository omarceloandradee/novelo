import { ArrowUpRight, BarChart3 } from "lucide-react";

import { ComparisonIndicator } from "@/components/reports/comparison-indicator";
import { DeferredLeadSourcesChart } from "@/components/reports/dashboard/deferred-charts";
import { IconBox, SectionHeading } from "@/components/shared/product-ui";
import { formatComparisonValue, formatMetricValue } from "@/lib/reports/value-format";
import { getReportSectionId } from "@/lib/reports/anchors";
import type { ReportDashboardLeadSource } from "@/types/report-dashboard";

const percentageFormatter = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function LeadSourcesSection({
  sources,
  total,
  filledSourceCount,
  currentPeriodLabel,
  idPrefix,
}: {
  sources: ReportDashboardLeadSource[];
  total: number;
  filledSourceCount: number;
  currentPeriodLabel: string;
  idPrefix?: string;
}) {
  const sectionId = getReportSectionId("origens-de-leads", idPrefix);
  const titleId = getReportSectionId("lead-sources-title", idPrefix);
  const sectionTitle = sources.length === 1 ? sources[0].name : "Indicadores adicionais";
  return (
    <section
      id={sectionId}
      className="surface-panel report-section scroll-mt-28 p-5 sm:p-7 lg:p-9"
      aria-labelledby={titleId}
    >
      <SectionHeading
        id={titleId}
        eyebrow="Indicadores adicionais"
        title={sectionTitle}
        description="Valores, participação e comparação dos indicadores informados no período."
        icon={<IconBox icon={BarChart3} tone="lilac" size="lg" />}
      />

      <div className="mt-7 grid gap-4 lg:grid-cols-12">
        <article className="purple-surface report-avoid-break relative overflow-hidden rounded-2xl bg-novelo-deep p-6 text-white lg:col-span-4 lg:min-h-72">
          <div className="relative flex h-full flex-col justify-between gap-10">
            <div className="flex items-start justify-between gap-4">
              <IconBox icon={BarChart3} tone="violet" size="lg" />
              <span className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white/70">
                {currentPeriodLabel}
              </span>
            </div>
            <div>
              <p className="text-sm text-white/55">Total informado</p>
              <p className="mt-2 text-5xl font-semibold tracking-[-0.05em] tabular-nums sm:text-6xl">
                {filledSourceCount === 0 ? "—" : formatMetricValue(total, "integer", 0)}
              </p>
              <p className="mt-3 text-sm text-white/55">
                {filledSourceCount === 0
                  ? "Nenhum indicador informado"
                  : `${filledSourceCount} ${filledSourceCount === 1 ? "indicador informado" : "indicadores informados"}`}
              </p>
            </div>
          </div>
        </article>

        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-8">
          {sources.map((source) => {
            const currentLabel = source.currentValue === null
              ? "Não informado"
              : formatMetricValue(source.currentValue, "integer", 0);
            const previousLabel = source.previousValue === null
              ? "Sem histórico anterior"
              : formatMetricValue(source.previousValue, "integer", 0);
            const variationLabel = source.comparison.state === "no_previous"
              ? "Sem histórico anterior"
              : formatComparisonValue(source.comparison, "integer", 0);

            return (
              <article
                key={source.id}
                className="report-avoid-break rounded-2xl bg-surface-soft p-5 ring-1 ring-border/60 transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-medium text-muted-foreground">{source.name}</h3>
                    <p className="mt-2 text-3xl font-semibold tracking-[-0.04em] tabular-nums">{currentLabel}</p>
                  </div>
                  <ArrowUpRight className="size-4 text-primary/45 dark:text-white/55" aria-hidden="true" />
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {source.sharePercentage === null
                    ? "Participação indisponível"
                    : `${percentageFormatter.format(source.sharePercentage)}% do total`}
                </p>
                <div className="mt-5 flex items-end justify-between gap-3">
                  <div>
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-muted-foreground/75">Anterior</p>
                    <p className="mt-1 text-sm font-medium tabular-nums">{previousLabel}</p>
                  </div>
                  <ComparisonIndicator state={source.comparison.state} value={variationLabel} />
                </div>
              </article>
            );
          })}
        </div>

        {filledSourceCount >= 2 && total > 0 ? (
          <div className="report-avoid-break rounded-2xl bg-surface-soft p-5 sm:p-6 lg:col-span-12">
            <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
              <div>
                <h3 className="text-lg font-semibold tracking-tight">Distribuição do período</h3>
                <p className="mt-1 text-sm text-muted-foreground">Participação de cada indicador no volume informado.</p>
              </div>
              <span className="rounded-full bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground shadow-surface">
                {formatMetricValue(total, "integer", 0)} informado
              </span>
            </div>
            <DeferredLeadSourcesChart
              sources={sources}
              periodLabel={currentPeriodLabel}
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}
