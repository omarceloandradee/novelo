import {
  BarChart3,
} from "lucide-react";

import { MetricGrid } from "@/components/reports/dashboard/metric-grid";
import { DeferredPlatformComparisonCharts } from "@/components/reports/dashboard/deferred-charts";
import { PlatformIcon } from "@/components/shared/platform-icon";
import { IconBox } from "@/components/shared/product-ui";
import { comparisonChartGroups } from "@/lib/reports/visualizations";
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
  const chartGroups = comparisonChartGroups(platform.metrics);
  const titleId = getReportSectionId(`platform-title-${platform.id}`, idPrefix);
  return (
    <section
      id={sectionId}
      className="surface-panel report-section scroll-mt-28 p-4 sm:p-6 lg:p-8"
      aria-labelledby={titleId}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <PlatformIcon platform={platform.slug} size={32} />
          <div>
            <h2 id={titleId} className="font-heading mt-1 text-3xl font-bold tracking-[-0.045em] text-foreground">
              {platform.name}
            </h2>
          </div>
        </div>
        <span className="text-sm text-muted-foreground">
          {platform.metrics.length} {platform.metrics.length === 1 ? "métrica" : "métricas"}
        </span>
      </div>

      {platform.metrics.length > 0 ? (
        <MetricGrid metrics={platform.metrics} />
      ) : (
        <div className="py-5 text-sm text-muted-foreground">
          Nenhuma métrica foi incluída neste relatório.
        </div>
      )}

      {chartGroups.length > 0 ? (
        <div className="mt-3 pt-5">
          <div className="flex items-start gap-3">
            <IconBox icon={BarChart3} tone="lime" />
            <div>
              <h3 className="font-semibold">Comparação com o mês anterior</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Escalas independentes preservam a leitura de cada indicador.
              </p>
            </div>
          </div>
          <div className="mt-6">
            <DeferredPlatformComparisonCharts
              groups={chartGroups}
              currentPeriodLabel={currentPeriodLabel}
              previousPeriodLabel={previousPeriodLabel}
            />
          </div>
        </div>
      ) : null}
    </section>
  );
}
