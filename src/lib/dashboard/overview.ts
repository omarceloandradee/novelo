import type { ReportStatus } from "@/types/database";

export type DashboardReport = {
  period_start: string;
  status: ReportStatus;
};

export type DashboardMonthRange = {
  currentPeriodStart: string;
  nextPeriodStart: string;
  historyStart: string;
};

type ReportActivity = "created" | "completed" | "published";

function formatPeriodStart(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}-01`;
}

function shiftPeriodStart(periodStart: string, offset: number) {
  const [year, month] = periodStart.split("-").map(Number);
  return formatPeriodStart(new Date(year, month - 1 + offset, 1));
}

export function getDashboardMonthRange(
  referenceDate = new Date(),
): DashboardMonthRange {
  const currentPeriodStart = formatPeriodStart(referenceDate);

  return {
    currentPeriodStart,
    nextPeriodStart: shiftPeriodStart(currentPeriodStart, 1),
    historyStart: shiftPeriodStart(currentPeriodStart, -5),
  };
}

export function calculateCompletionRate(total: number, completed: number) {
  if (total <= 0) return 0;
  return Math.round((completed / total) * 100);
}

export function formatReportActivity(
  count: number,
  activity: ReportActivity,
) {
  const noun = count === 1 ? "relatório" : "relatórios";
  if (activity === "created") {
    return `${count} ${noun} no mês de referência`;
  }

  const verb = {
    completed: count === 1 ? "concluído" : "concluídos",
    published: count === 1 ? "publicado" : "publicados",
  }[activity];

  return `${count} ${noun} ${verb}`;
}

export function normalizeMonthlyHistory(
  reports: DashboardReport[],
  range: DashboardMonthRange,
) {
  return Array.from({ length: 6 }, (_, index) => {
    const periodStart = shiftPeriodStart(range.historyStart, index);
    return {
      periodStart,
      totalReports: reports.filter((report) => report.period_start === periodStart)
        .length,
    };
  });
}

export function buildDashboardOverview(
  reports: DashboardReport[],
  activeClients: number,
  range = getDashboardMonthRange(),
) {
  const monthlyHistory = normalizeMonthlyHistory(reports, range);
  const currentMonthReports = reports.filter(
    (report) => report.period_start === range.currentPeriodStart,
  );
  const drafts = currentMonthReports.filter(
    (report) => report.status === "draft",
  ).length;
  const published = currentMonthReports.filter(
    (report) => report.status === "published",
  ).length;
  const completed = currentMonthReports.filter(
    (report) => report.status === "complete" || report.status === "published",
  ).length;
  const totalReports = currentMonthReports.length;

  return {
    currentMonth: {
      periodStart: range.currentPeriodStart,
      totalReports,
      drafts,
      completed,
      published,
      completionRate: calculateCompletionRate(totalReports, completed),
    },
    activeClients,
    monthlyHistory,
    activity: [
      {
        order: "01",
        label: "Criação",
        description: formatReportActivity(totalReports, "created"),
      },
      {
        order: "02",
        label: "Preenchimento",
        description: formatReportActivity(completed, "completed"),
      },
      {
        order: "03",
        label: "Publicação",
        description: formatReportActivity(published, "published"),
      },
    ],
  };
}
