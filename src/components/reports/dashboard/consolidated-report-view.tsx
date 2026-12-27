import { ClientLogo } from "@/components/clients/client-logo";
import { ConsolidatedTrends } from "@/components/reports/dashboard/consolidated-trends";
import { ReportSectionNavigation } from "@/components/reports/dashboard/report-section-navigation";
import { ReportDashboard } from "@/components/reports/dashboard/report-dashboard";
import { Brand } from "@/components/shared/brand";
import { createConsolidatedAnchorPrefix } from "@/lib/consolidated-reports/model";
import { formatReportPeriod } from "@/lib/reports/format";
import type { ReportPeriod } from "@/lib/reports/visualizations";

export function ConsolidatedReportView({ title, clientName, logoUrl, periods, titleAs = "h2" }: {
  title: string;
  clientName: string;
  logoUrl: string | null;
  periods: ReportPeriod[];
  titleAs?: "h1" | "h2";
}) {
  const Title = titleAs;
  const first = periods[0]?.periodStart;
  const last = periods.at(-1)?.periodStart;
  return (
    <div className="consolidated-report-view space-y-7">
      <header className="rounded-3xl bg-brand-lime p-6 text-brand-black sm:p-8">
        <Brand compact />
        <div className="mt-5 flex flex-wrap items-end justify-between gap-5">
          <div className="flex min-w-0 items-center gap-4">
            <ClientLogo name={clientName} url={logoUrl} framed accentColor="#000000" className="size-16 shrink-0 bg-white sm:size-20" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-brand-black/75">{clientName}</p>
              <Title className="font-heading mt-1 text-3xl font-bold tracking-tight wrap-break-word sm:text-4xl">{title}</Title>
            </div>
          </div>
          {first && last ? <dl className="min-w-0 rounded-2xl bg-brand-black p-4 text-white">
            <dt className="text-xs text-white/75">{periods.length} meses selecionados</dt>
            <dd className="mt-1 font-semibold">{formatReportPeriod(first)} a {formatReportPeriod(last)}</dd>
          </dl> : null}
        </div>
      </header>

      <ReportSectionNavigation label="Meses do consolidado" links={[
        { id: "visao-geral-consolidada", label: "Evolução" },
        ...periods.map(({ periodStart }, index) => ({
          id: createConsolidatedAnchorPrefix(periodStart, index) + "-periodo",
          label: formatReportPeriod(periodStart),
        })),
      ]} />

      <ConsolidatedTrends periods={periods} />
      <div className="space-y-10">
        {periods.map(({ periodStart, data }, index) => {
          const prefix = createConsolidatedAnchorPrefix(periodStart, index);
          return (
            <section key={periodStart} id={prefix + "-periodo"} className="scroll-mt-28">
              <ReportDashboard data={data} embedded idPrefix={prefix} />
            </section>
          );
        })}
      </div>
    </div>
  );
}
