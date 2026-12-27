import type {
  ConsolidatedReportListItem,
  ConsolidatedReportPeriod,
} from "@/types/consolidated-report";

export function sortConsolidatedPeriods<T extends { periodStart: string }>(
  periods: T[],
) {
  return periods.toSorted((left, right) =>
    left.periodStart.localeCompare(right.periodStart),
  );
}

export function createConsolidatedAnchorPrefix(periodStart: string, index: number) {
  const [year, month] = periodStart.split("-");
  return `${year}-${month}-${index + 1}`;
}

export function mapConsolidatedReportListItems(
  rows: {
    id: string;
    title: string;
    status: ConsolidatedReportListItem["status"];
    clientId: string;
    clientName: string;
    clientLogoPath: string | null;
    updatedAt: string;
    periods: { periodStart: string }[];
  }[],
): ConsolidatedReportListItem[] {
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    status: row.status,
    clientId: row.clientId,
    clientName: row.clientName,
    clientLogoPath: row.clientLogoPath,
    periodStarts: sortConsolidatedPeriods(row.periods).map(
      (period) => period.periodStart,
    ),
    updatedAt: row.updatedAt,
  }));
}

export function getUnavailableSelectedPeriods(
  selectedPeriods: ConsolidatedReportPeriod[],
) {
  return selectedPeriods.filter((period) => period.status !== "published");
}
