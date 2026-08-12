import type { CSSProperties } from "react";

import { DashboardNavigation } from "@/components/reports/dashboard/dashboard-navigation";
import { LeadSourcesSection } from "@/components/reports/dashboard/lead-sources-section";
import { OverviewSection } from "@/components/reports/dashboard/overview-section";
import { PlatformSection } from "@/components/reports/dashboard/platform-section";
import { ReportHeader } from "@/components/reports/dashboard/report-header";
import { getReportSectionId } from "@/lib/reports/anchors";
import type { ReportDashboardData } from "@/types/report-dashboard";

type DashboardStyle = CSSProperties & {
  "--report-accent"?: string;
};

export function ReportDashboard({
  data,
  embedded = false,
  idPrefix,
}: {
  data: ReportDashboardData;
  embedded?: boolean;
  idPrefix?: string;
}) {
  const style: DashboardStyle = data.client.accentColor
    ? { "--report-accent": data.client.accentColor }
    : {};

  return (
    <article
      id={idPrefix ? getReportSectionId("relatorio", idPrefix) : undefined}
      className="report-dashboard space-y-8 sm:space-y-10"
      style={style}
    >
      <ReportHeader data={data} embedded={embedded} />
      {!embedded ? (
        <DashboardNavigation
          platforms={data.platforms}
          leadSources={data.leadSources}
          idPrefix={idPrefix}
        />
      ) : null}
      <OverviewSection overview={data.overview} idPrefix={idPrefix} />
      {data.platforms.map((platform) => (
        <PlatformSection
          key={platform.id}
          platform={platform}
          currentPeriodLabel={data.report.periodLabel}
          previousPeriodLabel={data.report.previousPeriodLabel}
          idPrefix={idPrefix}
        />
      ))}
      {data.leadSources.length > 0 || (data.leadSourceGroups && data.leadSourceGroups.length > 0) ? (
        <LeadSourcesSection
          sources={data.leadSources}
          groups={data.leadSourceGroups}
          total={data.leadTotal}
          filledSourceCount={data.filledLeadSourceCount}
          currentPeriodLabel={data.report.periodLabel}
          idPrefix={idPrefix}
        />
      ) : null}
    </article>
  );
}
