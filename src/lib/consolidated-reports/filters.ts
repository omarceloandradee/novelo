import type {
  ConsolidatedReportFilters,
  ConsolidatedReportListItem,
} from "@/types/consolidated-report";

export function filterConsolidatedReports(
  reports: ConsolidatedReportListItem[],
  filters: ConsolidatedReportFilters,
) {
  return reports.filter((report) => {
    const matchesClient = !filters.clientId || report.clientId === filters.clientId;
    const matchesStatus = !filters.status || report.status === filters.status;
    const matchesYear =
      !filters.year ||
      report.periodStarts.some(
        (periodStart) => Number(periodStart.slice(0, 4)) === filters.year,
      );

    return matchesClient && matchesStatus && matchesYear;
  });
}
