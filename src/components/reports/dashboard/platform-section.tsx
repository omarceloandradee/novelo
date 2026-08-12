import {
  BarChart3,
} from "lucide-react";

import { MetricCard } from "@/components/reports/dashboard/metric-card";
import { DeferredPlatformComparisonCharts } from "@/components/reports/dashboard/deferred-charts";
import { PlatformIcon } from "@/components/shared/platform-icon";
import { IconBox } from "@/components/shared/product-ui";
import { Badge } from "@/components/ui/badge";
import { getReportSectionId } from "@/lib/reports/anchors";
import type { ReportDashboardPlatform } from "@/types/report-dashboard";

export function PlatformSection({
  platform,
  currentPeriodLabel,
  previousPeriodLabel,
  idPrefix,
}: {
  platform: ReportDashboardPlatform;
  currentPeriodLabel: string;
  previousPeriodLabel: string;
  idPrefix?: string;
}) {
  const sectionId = getReportSectionId(`plataforma-${platform.slug}`, idPrefix);
  const titleId = getReportSectionId(`platform-title-${platform.id}`, idPrefix);
  return (
    <section
      id={sectionId}
      className="surface-panel report-section scroll-mt-28 p-4 sm:p-6 lg:p-8"
      aria-labelledby={titleId}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <span className="grid size-11 place-items-center rounded-xl bg-primary/10">
            <PlatformIcon platform={platform.slug} size={24} />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Módulo de performance</p>
            <h2 id={titleId} className="font-heading mt-1 text-3xl font-bold tracking-[-0.045em] text-primary">
              {platform.name}
            </h2>
          </div>
        </div>
        <Badge variant="secondary" className="h-8 px-3">
          {platform.metrics.length} {platform.metrics.length === 1 ? "métrica" : "métricas"}
        </Badge>
      </div>

      {platform.metrics.length > 0 ? (
        <div className="mt-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {platform.metrics.map((metric, index) => (
            <MetricCard
              key={metric.id}
              metric={metric}
              featured={index === 0 && platform.metrics.length > 2}
              tone={index % 3 === 1 ? "lavender" : "plain"}
            />
          ))}
        </div>
      ) : (
        <div className="mt-7 rounded-xl bg-surface-soft p-8 text-center text-sm text-muted-foreground">
          Nenhuma métrica foi incluída neste relatório.
        </div>
      )}

      {platform.chartGroups.length > 0 ? (
        <div className="report-avoid-break mt-6 rounded-2xl bg-surface-soft p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <IconBox icon={BarChart3} tone="dark" />
            <div>
              <h3 className="font-semibold">Comparação com o mês anterior</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Escalas independentes preservam a leitura de cada indicador.
              </p>
            </div>
          </div>
          <div className="mt-6">
            <DeferredPlatformComparisonCharts
              groups={platform.chartGroups}
              currentPeriodLabel={currentPeriodLabel}
              previousPeriodLabel={previousPeriodLabel}
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
