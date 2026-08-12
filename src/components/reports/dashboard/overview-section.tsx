import {
  CircleMinus,
  Layers3,
  ListChecks,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { IconBox, SectionHeading } from "@/components/shared/product-ui";
import { getReportSectionId } from "@/lib/reports/anchors";
import type { ReportDashboardOverview } from "@/types/report-dashboard";

export function OverviewSection({
  overview,
  idPrefix,
}: {
  overview: ReportDashboardOverview;
  idPrefix?: string;
}) {
  const sectionId = getReportSectionId("visao-geral", idPrefix);
  const titleId = getReportSectionId("overview-title", idPrefix);
  const comparableTotal = overview.positiveCount + overview.negativeCount + overview.neutralCount;
  const distribution = [
    { label: "Positivos", value: overview.positiveCount, className: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-300" },
    { label: "Negativos", value: overview.negativeCount, className: "bg-rose-500", text: "text-rose-700 dark:text-rose-300" },
    { label: "Neutros", value: overview.neutralCount, className: "bg-novelo-lilac", text: "text-muted-foreground" },
  ];

  return (
    <section id={sectionId} className="scroll-mt-28 space-y-5" aria-labelledby={titleId}>
      <SectionHeading
        id={titleId}
        eyebrow="Resumo executivo"
        title="Visão geral"
        description="Leitura consolidada dos indicadores disponíveis neste período."
      />

      <div className="grid gap-4 lg:grid-cols-12">
        <article className="surface-panel report-avoid-break p-6 lg:col-span-7 lg:row-span-2 sm:p-7">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">Distribuição de performance</p>
              <h3 className="mt-2 text-2xl font-semibold tracking-[-0.035em]">Resultados comparáveis</h3>
              <p className="mt-1 text-sm text-muted-foreground">Sem criação de score artificial.</p>
            </div>
            <div className="rounded-xl bg-novelo-deep px-4 py-3 text-white">
              <p className="text-[10px] text-white/45">Indicadores</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums">{comparableTotal}</p>
            </div>
          </div>

          <div className="mt-8 flex h-4 overflow-hidden rounded-full bg-muted" aria-label="Distribuição dos resultados">
            {distribution.map((item) => (
              <span
                key={item.label}
                className={item.className}
                style={{ width: `${comparableTotal ? (item.value / comparableTotal) * 100 : 0}%` }}
                title={`${item.label}: ${item.value}`}
              />
            ))}
          </div>

          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            {distribution.map((item) => (
              <div key={item.label} className="rounded-xl bg-surface-soft p-4">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <span className={`size-2 rounded-full ${item.className}`} aria-hidden="true" />
                  {item.label}
                </div>
                <p className={`mt-3 text-3xl font-semibold tracking-tight tabular-nums ${item.text}`}>{item.value}</p>
              </div>
            ))}
          </div>

          {overview.noPreviousCount > 0 ? (
            <p className="mt-5 text-xs text-muted-foreground">
              {overview.noPreviousCount} métricas preenchidas ainda não possuem histórico anterior.
            </p>
          ) : null}
        </article>

        <article className="report-avoid-break rounded-2xl bg-surface-soft p-5 ring-1 ring-border/60 lg:col-span-5">
          <div className="flex items-start justify-between">
            <IconBox icon={Layers3} tone="dark" />
            <span className="text-4xl font-semibold tracking-[-0.055em] tabular-nums text-primary">{overview.platformCount}</span>
          </div>
          <p className="mt-8 font-semibold text-primary">Plataformas analisadas</p>
          <p className="mt-1 text-xs text-muted-foreground">Módulos presentes no snapshot</p>
        </article>

        <article className="purple-surface report-avoid-break rounded-2xl bg-novelo-deep p-5 text-white lg:col-span-5">
          <div className="flex items-start justify-between">
            <IconBox icon={ListChecks} tone="violet" />
            <span className="text-4xl font-semibold tracking-[-0.055em] tabular-nums">{overview.metricFilled}</span>
          </div>
          <p className="mt-8 font-semibold">Métricas preenchidas</p>
          <p className="mt-1 text-xs text-white/45">Valores disponíveis no período</p>
        </article>

        <article className="surface-panel report-avoid-break grid gap-3 p-4 sm:grid-cols-3 lg:col-span-12">
          {[
            [TrendingUp, "Indicadores positivos", overview.positiveCount, "positive"],
            [TrendingDown, "Indicadores negativos", overview.negativeCount, "negative"],
            [CircleMinus, "Neutros ou estáveis", overview.neutralCount, "neutral"],
          ].map(([Icon, label, value, tone]) => (
            <div key={String(label)} className="flex items-center gap-3 rounded-xl bg-surface-soft p-4">
              <IconBox icon={Icon as typeof TrendingUp} tone={tone as "positive" | "negative" | "neutral"} />
              <div>
                <p className="text-xl font-semibold tabular-nums">{String(value)}</p>
                <p className="text-xs text-muted-foreground">{String(label)}</p>
              </div>
            </div>
          ))}
        </article>
      </div>
    </section>
  );
}
