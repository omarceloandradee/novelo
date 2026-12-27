import { CalendarDays } from "lucide-react";

import { ConsolidatedTrends, getConsolidatedTrendPrintPageCount } from "@/components/reports/dashboard/consolidated-trends";
import { ClientLogo } from "@/components/clients/client-logo";
import { displayReportAccent } from "@/components/reports/report-accent";
import { Brand } from "@/components/shared/brand";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { buildConsolidatedPublishedDashboardData } from "@/lib/consolidated-reports/published-payload";
import { formatReportPeriod } from "@/lib/reports/format";
import type { ReportDashboardData } from "@/types/report-dashboard";
import type { ConsolidatedPublishedPayload } from "@/types/consolidated-report";

import {
  ConsolidatedPeriodLeadsPrintPage,
  ConsolidatedPeriodPrintPage,
} from "./report-print-layout";

function ConsolidatedPrintCover({ payload, totalPages }: {
  payload: ConsolidatedPublishedPayload;
  totalPages: number;
}) {
  return (
    <section className="print-page print-cover">
      <div className="relative flex h-full flex-col justify-between">
        <Brand className="print-brand" />
        <div className="grid grid-cols-[1.1fr_0.9fr] items-end gap-12">
          <div>
            <div className="flex items-center gap-5">
              <ClientLogo
                name={payload.client.name}
                url={getClientLogoUrl(payload.client.logoPath)}
                className="size-24 shadow-none"
                framed
                accentColor={displayReportAccent(payload.client.primaryColor)}
              />
              <div>
                <p className="print-cover-overline">Cliente</p>
                <p className="mt-1 text-[16pt] font-semibold text-foreground">{payload.client.name}</p>
              </div>
            </div>
            <h1 className="font-heading mt-12 text-[34pt] font-bold leading-[0.98] tracking-[-0.06em] text-foreground">
              {payload.title}
            </h1>
            <div className="mt-7 flex items-center gap-3 text-[11pt] text-muted-foreground">
              <span className="h-1.5 w-12 rounded-full bg-primary" aria-hidden="true" />
              {formatReportPeriod(payload.periodRange.start)} a {formatReportPeriod(payload.periodRange.end)}
            </div>
          </div>
          <dl className="space-y-4">
            <div className="print-cover-detail">
              <dt><CalendarDays className="size-4" aria-hidden="true" />Períodos incluídos</dt>
              <dd className="consolidated-print-periods">{payload.includedPeriods.map(formatReportPeriod).join(" · ")}</dd>
            </div>
            <div className="print-cover-status">
              {payload.reports.length} {payload.reports.length === 1 ? "mês" : "meses"}
            </div>
          </dl>
        </div>
        <p className="text-[8pt] tracking-wide text-muted-foreground">Novelo · Relatório confidencial</p>
      </div>
      <footer className="print-page-footer">
        <span>Novelo</span><span>{payload.client.name}</span>
        <span>{formatReportPeriod(payload.periodRange.start)} — {formatReportPeriod(payload.periodRange.end)}</span>
        <span>Página 1 de {totalPages}</span>
      </footer>
    </section>
  );
}

function splitPlatforms(platforms: ReportDashboardData["platforms"]) {
  if (!platforms.length) return [];
  const pages: ReportDashboardData["platforms"][] = [];
  for (let index = 0; index < platforms.length; index += 2) {
    pages.push(platforms.slice(index, index + 2));
  }
  return pages;
}

export function ConsolidatedReportPrintLayout({ payload }: { payload: ConsolidatedPublishedPayload }) {
  const periods = payload.reports.map((report) => ({
    periodStart: report.periodStart,
    data: buildConsolidatedPublishedDashboardData(report, getClientLogoUrl(report.client.logoPath)),
  }));
  const trendPageCount = getConsolidatedTrendPrintPageCount(periods);
  const detailPages = periods.flatMap((period) => {
    const platformPages = splitPlatforms(period.data.platforms);
    const leadMetricCount = period.data.leadSourceGroups.reduce(
      (count, group) => count + group.metrics.length,
      0,
    );
    const canInlineLeads = period.data.leadSourceGroups.length > 0
      && leadMetricCount <= 6
      && platformPages.length <= 1;
    const pages: Array<
      | {
          kind: "platforms";
          period: (typeof periods)[number];
          platforms: ReportDashboardData["platforms"];
          includeLeadSummary: boolean;
        }
      | { kind: "leads"; period: (typeof periods)[number] }
    > = platformPages.map((platforms, index) => ({
        kind: "platforms" as const,
        period,
        platforms,
        includeLeadSummary: canInlineLeads && index === platformPages.length - 1,
      }));

    if (!platformPages.length && (!period.data.leadSourceGroups.length || canInlineLeads)) {
      pages.push({
        kind: "platforms",
        period,
        platforms: [],
        includeLeadSummary: canInlineLeads,
      });
    }

    if (period.data.leadSourceGroups.length && !canInlineLeads) {
      pages.push({ kind: "leads", period });
    }

    return pages;
  });
  const totalPages = 1 + trendPageCount + detailPages.length;
  const periodPageStart = 2 + trendPageCount;

  return (
    <article className="print-document public-report-light">
      <ConsolidatedPrintCover payload={payload} totalPages={totalPages} />
      <ConsolidatedTrends
        periods={periods}
        print
        pageStart={2}
        totalPages={totalPages}
      />
      {detailPages.map((entry, index) => entry.kind === "leads" ? (
        <ConsolidatedPeriodLeadsPrintPage
          key={`${entry.period.periodStart}-leads`}
          data={entry.period.data}
          page={periodPageStart + index}
          totalPages={totalPages}
        />
      ) : (
        <ConsolidatedPeriodPrintPage
          key={`${entry.period.periodStart}-platforms-${index}`}
          data={entry.period.data}
          platforms={entry.platforms}
          includeLeadSummary={entry.includeLeadSummary}
          page={periodPageStart + index}
          totalPages={totalPages}
        />
      ))}
    </article>
  );
}
