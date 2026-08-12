import { CalendarDays } from "lucide-react";

import { ClientLogo } from "@/components/clients/client-logo";
import { Brand } from "@/components/shared/brand";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { buildConsolidatedPublishedDashboardData } from "@/lib/consolidated-reports/published-payload";
import { formatReportPeriod } from "@/lib/reports/format";
import type { ConsolidatedPublishedPayloadV1 } from "@/types/consolidated-report";

import { ReportPrintLayout } from "./report-print-layout";

function ConsolidatedPrintCover({
  payload,
}: {
  payload: ConsolidatedPublishedPayloadV1;
}) {
  return (
    <section className="print-page print-cover">
      <div className="print-cover-orb print-cover-orb-large" aria-hidden="true" />
      <div className="print-cover-orb print-cover-orb-small" aria-hidden="true" />
      <div className="relative flex h-full flex-col justify-between">
        <Brand sidebar className="print-brand" />
        <div className="grid grid-cols-[1.1fr_0.9fr] items-end gap-12">
          <div>
            <div className="flex items-center gap-5">
              <ClientLogo
                name={payload.client.name}
                url={getClientLogoUrl(payload.client.logoPath)}
                className="size-24 border-white/20 bg-white shadow-none"
              />
              <div>
                <p className="print-cover-overline">Cliente</p>
                <p className="mt-1 text-[16pt] font-semibold text-white">
                  {payload.client.name}
                </p>
              </div>
            </div>
            <h1 className="font-heading mt-12 text-[34pt] font-bold leading-[0.98] tracking-[-0.06em] text-white">
              {payload.title}
            </h1>
            <div className="mt-7 flex items-center gap-3 text-[11pt] text-white/70">
              <span className="h-1.5 w-12 rounded-full bg-novelo-lilac" />
              {formatReportPeriod(payload.periodRange.start)} a {formatReportPeriod(payload.periodRange.end)}
            </div>
          </div>
          <dl className="space-y-4">
            <div className="print-cover-detail">
              <dt>
                <CalendarDays className="size-4" aria-hidden="true" />
                Períodos incluídos
              </dt>
              <dd className="consolidated-print-periods">
                {payload.includedPeriods.map(formatReportPeriod).join(" · ")}
              </dd>
            </div>
            <div className="print-cover-status">
              {payload.reports.length} {payload.reports.length === 1 ? "mês" : "meses"}
            </div>
          </dl>
        </div>
        <p className="text-[8pt] tracking-wide text-white/45">
          Novelo · Relatório confidencial
        </p>
      </div>
    </section>
  );
}

export function ConsolidatedReportPrintLayout({
  payload,
}: {
  payload: ConsolidatedPublishedPayloadV1;
}) {
  return (
    <article className="print-document public-report-light">
      <ConsolidatedPrintCover payload={payload} />
      {payload.reports.map((report) => (
        <section
          key={report.periodStart}
          className="consolidated-print-month"
          aria-label={`Relatório de ${formatReportPeriod(report.periodStart)}`}
        >
          <ReportPrintLayout
            data={buildConsolidatedPublishedDashboardData(
              report,
              getClientLogoUrl(report.client.logoPath),
            )}
            showCover={false}
            periodHeading={formatReportPeriod(report.periodStart)}
          />
        </section>
      ))}
    </article>
  );
}
