export const DASHBOARD_MONTHS = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
] as const;

export const MIN_DASHBOARD_YEAR = 1900;
export const MAX_DASHBOARD_YEAR = 9999;

export type DashboardPeriod = {
  month: number;
  year: number;
};

export type DashboardPeriodSearchParams = {
  month?: string | string[];
  year?: string | string[];
};

function isValidYear(value: string) {
  if (!/^\d{4}$/.test(value)) return false;

  const year = Number(value);
  return year >= MIN_DASHBOARD_YEAR && year <= MAX_DASHBOARD_YEAR;
}

export function getCurrentDashboardPeriod(now = new Date()): DashboardPeriod {
  return {
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  };
}

export function parseDashboardPeriod(
  params: DashboardPeriodSearchParams,
  now = new Date(),
): DashboardPeriod {
  const currentPeriod = getCurrentDashboardPeriod(now);

  if (params.month === undefined && params.year === undefined) {
    return currentPeriod;
  }

  if (
    typeof params.month !== "string" ||
    typeof params.year !== "string" ||
    !/^\d{1,2}$/.test(params.month) ||
    !isValidYear(params.year)
  ) {
    return currentPeriod;
  }

  const month = Number(params.month);
  if (month < 1 || month > 12) return currentPeriod;

  return { month, year: Number(params.year) };
}

export function formatDashboardPeriod({ month, year }: DashboardPeriod) {
  return `${DASHBOARD_MONTHS[month - 1]} de ${year}`;
}

export function dashboardPeriodFromPeriodStart(
  periodStart: string,
): DashboardPeriod | null {
  const match = /^(\d{4})-(\d{2})-01$/.exec(periodStart);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  if (
    year < MIN_DASHBOARD_YEAR ||
    year > MAX_DASHBOARD_YEAR ||
    month < 1 ||
    month > 12
  ) {
    return null;
  }

  return { month, year };
}

export function dashboardPeriodFromMonthValue(
  monthValue: string,
): DashboardPeriod | null {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthValue)) return null;
  return dashboardPeriodFromPeriodStart(`${monthValue}-01`);
}

export function dashboardPeriodToMonthValue({ month, year }: DashboardPeriod) {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function createDashboardPeriodHref({ month, year }: DashboardPeriod) {
  return `/dashboard?month=${month}&year=${year}`;
}

export function createDashboardPeriodDate({ month, year }: DashboardPeriod) {
  return new Date(year, month - 1, 1, 12);
}

export function compareDashboardPeriods(
  left: DashboardPeriod,
  right: DashboardPeriod,
) {
  const leftKey = left.year * 12 + left.month;
  const rightKey = right.year * 12 + right.month;

  return leftKey === rightKey ? 0 : leftKey < rightKey ? -1 : 1;
}
