import { CalendarRange } from "lucide-react";

import { ClientLogo } from "@/components/clients/client-logo";
import { ReportDashboard } from "@/components/reports/dashboard/report-dashboard";
import { AppSurface, IconBox } from "@/components/shared/product-ui";
import { getClientLogoUrl } from "@/lib/clients/logo";
import {
  buildConsolidatedPublishedDashboardData,
} from "@/lib/consolidated-reports/published-payload";
import { createConsolidatedAnchorPrefix } from "@/lib/consolidated-reports/model";
import { formatReportPeriod } from "@/lib/reports/format";
import type { ConsolidatedPublishedPayloadV1 } from "@/types/consolidated-report";

export function ConsolidatedPublishedReportView({
  payload,
  titleAs = "h2",
}: {
  payload: ConsolidatedPublishedPayloadV1;
  titleAs?: "h1" | "h2";
}) {
  const Heading = titleAs;
  const periods = payload.includedPeriods;

  return (
    <>
      <AppSurface className="overflow-hidden">
        <div className="purple-surface grid gap-6 bg-primary-container p-6 text-white sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center">
          <ClientLogo
            name={payload.client.name}
            url={getClientLogoUrl(payload.client.logoPath)}
            className="size-20 border-white/15 bg-white"
          />
          <div className="flex min-h-20 flex-col justify-center">
            <Heading className="font-heading text-3xl font-semibold tracking-tight sm:text-4xl">
              {payload.title}
            </Heading>
            <p className="mt-2 text-lg text-white/75">{payload.client.name}</p>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-white/70">
              <CalendarRange className="size-4" aria-hidden="true" />
              {formatReportPeriod(payload.periodRange.start)} a {formatReportPeriod(payload.periodRange.end)}
            </div>
            <p className="mt-3 text-sm leading-6 text-white/60">
              {periods.map((period) => formatReportPeriod(period)).join(" · ")}
            </p>
          </div>
        </div>
      </AppSurface>

      <nav
        className="sticky top-4 z-20 mx-auto max-w-fit rounded-full bg-card/95 p-1.5 shadow-elevated backdrop-blur-xl"
        aria-label="Navegação pelos meses do consolidado"
      >
        <div className="flex max-w-[calc(100vw-3rem)] gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <a
            className="shrink-0 rounded-full bg-primary px-3 py-2 text-[13px] font-semibold text-white"
            href="#visao-geral-consolidada"
          >
            Visão geral
          </a>
          {payload.reports.map((report, index) => {
            const prefix = createConsolidatedAnchorPrefix(report.periodStart, index);
            return (
              <a
                key={report.periodStart}
                className="shrink-0 rounded-full px-3 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
                href={`#${prefix}-periodo`}
              >
                {formatReportPeriod(report.periodStart)}
              </a>
            );
          })}
        </div>
      </nav>

      <section id="visao-geral-consolidada" className="scroll-mt-28">
        <AppSurface>
          <div className="flex items-center gap-3 p-6 sm:p-8">
            <IconBox icon={CalendarRange} tone="violet" />
            <div>
              <h2 className="font-heading text-xl font-semibold">Meses incluídos</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {periods.map((period) => formatReportPeriod(period)).join(" · ")}
              </p>
            </div>
          </div>
        </AppSurface>
      </section>

      <div className="space-y-12">
        {payload.reports.map((report, index) => {
          const prefix = createConsolidatedAnchorPrefix(report.periodStart, index);
          const dashboardData = buildConsolidatedPublishedDashboardData(
            report,
            getClientLogoUrl(report.client.logoPath),
          );

          return (
            <section
              key={report.periodStart}
              id={`${prefix}-periodo`}
              className="scroll-mt-28 space-y-6"
            >
              <div>
                <p className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-primary">
                  Período
                </p>
                <h2 className="font-heading mt-1 text-3xl font-semibold tracking-tight">
                  {formatReportPeriod(report.periodStart)}
                </h2>
              </div>
              <ReportDashboard data={dashboardData} embedded idPrefix={prefix} />
            </section>
          );
        })}
      </div>
    </>
  );
}
