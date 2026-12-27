import { ConsolidatedReportView } from "@/components/reports/dashboard/consolidated-report-view";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { buildConsolidatedPublishedDashboardData } from "@/lib/consolidated-reports/published-payload";
import type { ConsolidatedPublishedPayload } from "@/types/consolidated-report";

export function ConsolidatedPublishedReportView({ payload, titleAs = "h2" }: {
  payload: ConsolidatedPublishedPayload;
  titleAs?: "h1" | "h2";
}) {
  return (
    <ConsolidatedReportView
      title={payload.title}
      clientName={payload.client.name}
      logoUrl={getClientLogoUrl(payload.client.logoPath)}
      titleAs={titleAs}
      periods={payload.reports.map((report) => ({
        periodStart: report.periodStart,
        data: buildConsolidatedPublishedDashboardData(report, getClientLogoUrl(report.client.logoPath)),
      }))}
    />
  );
}
