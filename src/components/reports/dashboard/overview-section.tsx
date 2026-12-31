import { Layers3, ListChecks } from "lucide-react";
import { ResultsDistribution } from "@/components/reports/dashboard/results-distribution";
import { IconBox, SectionHeading } from "@/components/shared/product-ui";
import { getReportSectionId } from "@/lib/reports/anchors";
import type { ReportDashboardData } from "@/types/report-dashboard";

export function OverviewSection({ data, idPrefix }: { data: ReportDashboardData; idPrefix?: string }) {
  const titleId = getReportSectionId("overview-title", idPrefix);
  const stats = [
    { icon: Layers3, title: "Plataformas analisadas", value: data.overview.platformCount },
    { icon: ListChecks, title: "Métricas preenchidas", value: data.overview.metricFilled, total: data.overview.metricTotal },
  ];
  return (
    <section id={getReportSectionId("visao-geral", idPrefix)} className="scroll-mt-28 space-y-5" aria-labelledby={titleId}>
      <SectionHeading id={titleId} eyebrow="Resumo executivo" title="Visão geral" />
      <div className="surface-panel grid gap-6 p-5 sm:p-7 lg:grid-cols-[1fr_1.5fr]">
        <dl className="grid gap-4 self-start sm:grid-cols-2 lg:grid-cols-1">
          {stats.map(({ icon, title, value, total }) => (
            <div key={title} className="flex items-center gap-3">
              <IconBox icon={icon} tone="lime" />
              <div>
                <dt className="text-sm text-muted-foreground">{title}</dt>
                <dd className="text-2xl font-bold tabular-nums">{value}{total !== undefined ? <span className="ml-1 text-sm font-normal text-muted-foreground">de {total}</span> : null}</dd>
              </div>
            </div>
          ))}
        </dl>
        <div className="border-t border-border pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
          <h3 className="mb-4 text-sm font-semibold">Distribuição dos resultados comparáveis</h3>
          <ResultsDistribution data={data} />
        </div>
      </div>
    </section>
  );
}
