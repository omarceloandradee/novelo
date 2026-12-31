import { ReportSectionNavigation } from "@/components/reports/dashboard/report-section-navigation";
import { getReportSectionId } from "@/lib/reports/anchors";
import type { ReportDashboardLeadSource, ReportDashboardLeadSourceGroup, ReportDashboardPlatform } from "@/types/report-dashboard";

export function DashboardNavigation({ platforms, leadSources, leadSourceGroups, idPrefix }: {
  platforms: ReportDashboardPlatform[];
  leadSources: ReportDashboardLeadSource[];
  leadSourceGroups?: ReportDashboardLeadSourceGroup[];
  idPrefix?: string;
}) {
  const links = [
    { id: getReportSectionId("visao-geral", idPrefix), label: "Visão geral" },
    ...platforms.map(({ name, slug }) => ({ id: getReportSectionId("plataforma-" + slug, idPrefix), label: name, icon: slug })),
    ...(leadSources.length > 0 || (leadSourceGroups?.length ?? 0) > 0
      ? [{ id: getReportSectionId("origens-leads", idPrefix), label: "Leads por origem", icon: "leads" }]
      : []),
  ];
  return <ReportSectionNavigation links={links} label="Navegação pelas seções do relatório" />;
}
