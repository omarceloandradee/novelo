import type { CSSProperties } from "react";

import { DashboardNavigation } from "@/components/reports/dashboard/dashboard-navigation";
import { LeadSourcesSection } from "@/components/reports/dashboard/lead-sources-section";
import { OverviewSection } from "@/components/reports/dashboard/overview-section";
import { PlatformSection } from "@/components/reports/dashboard/platform-section";
import { ReportHeader } from "@/components/reports/dashboard/report-header";
import type { ReportDashboardData } from "@/types/report-dashboard";

type DashboardStyle = CSSProperties & {
  "--report-accent"?: string;
};

export function ReportDashboard({ data }: { data: ReportDashboardData }) {
  const style: DashboardStyle = data.client.accentColor
    ? { "--report-accent": data.client.accentColor }
    : {};

  return (
    <article className="report-dashboard space-y-8 sm:space-y-10" style={style}>
      <ReportHeader data={data} />
      <DashboardNavigation
        platforms={data.platforms}
        hasLeadSources={data.leadSources.length > 0}
      />
      <OverviewSection overview={data.overview} />
      {data.platforms.map((platform) => (
        <PlatformSection
          key={platform.id}
          platform={platform}
          currentPeriodLabel={data.report.periodLabel}
          previousPeriodLabel={data.report.previousPeriodLabel}
        />
      ))}
      {data.leadSources.length > 0 ? (
        <LeadSourcesSection
          sources={data.leadSources}
          total={data.leadTotal}
          filledSourceCount={data.filledLeadSourceCount}
          currentPeriodLabel={data.report.periodLabel}
        />
      ) : null}
    </article>
  );
}
