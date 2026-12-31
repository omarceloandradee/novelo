import { formatReportPeriod } from "@/lib/reports/format";
import type { ReportDashboardChartGroup, ReportDashboardData, ReportDashboardLeadSourceGroup, ReportDashboardMetric } from "@/types/report-dashboard";

export type ReportPeriod = { periodStart: string; data: ReportDashboardData };
export type TrendPoint = {
  label: string;
  tick: string;
  value: number | null;
  missingPeriod?: boolean;
  metricIncluded?: boolean;
};
export type TrendPresentation = "summary" | "bars" | "line";
export type MetricTrend = {
  key: string;
  kind: "platform" | "lead";
  platform: string;
  platformSlug: string;
  metric: string;
  valueType: ReportDashboardMetric["valueType"];
  decimalPlaces: number;
  points: TrendPoint[];
  presentation: TrendPresentation;
};

export type LeadCountRow = {
  id: string;
  metricId: string;
  name: string;
  currentValue: number | null;
  previousValue: number | null;
  comparison: ReportDashboardLeadSourceGroup["metrics"][number]["comparison"];
};

export function isZeroOnlyLeadCountRows(
  rows: Array<Pick<LeadCountRow, "currentValue" | "previousValue">>,
  hasPreviousPeriod: boolean,
) {
  return rows.length > 0 && rows.every(({ currentValue, previousValue }) =>
    currentValue === 0 && (hasPreviousPeriod ? previousValue === 0 : previousValue === null),
  );
}

export function leadCountRows(groups: ReportDashboardLeadSourceGroup[]): LeadCountRow[] {
  return groups.flatMap(({ id, name, metrics }) => {
    const countMetrics = metrics.filter(
      ({ slug, valueType }) => slug === "leads" && valueType === "integer",
    );
    if (countMetrics.length !== 1) return [];
    const metric = countMetrics[0];
    const isValidCount = (value: number | null) =>
      value === null || (Number.isInteger(value) && value >= 0);
    if (!isValidCount(metric.currentValue) || !isValidCount(metric.previousValue)) return [];
    return [{
      id,
      metricId: metric.id,
      name,
      currentValue: metric.currentValue,
      previousValue: metric.previousValue,
      comparison: metric.comparison,
    }];
  });
}

export function summarizeLeadCountRows(groups: ReportDashboardLeadSourceGroup[]) {
  const rows = leadCountRows(groups);
  const hasAllSources = groups.length > 0 && rows.length === groups.length;
  const isCount = (value: number | null): value is number =>
    value !== null && Number.isFinite(value) && Number.isInteger(value) && value >= 0;
  const currentComplete = hasAllSources && rows.every(({ currentValue }) => isCount(currentValue));
  const previousComplete = hasAllSources && rows.every(({ previousValue }) => isCount(previousValue));
  const currentTotal = currentComplete
    ? rows.reduce((total, row) => total + (row.currentValue ?? 0), 0)
    : null;
  const previousTotal = previousComplete
    ? rows.reduce((total, row) => total + (row.previousValue ?? 0), 0)
    : null;

  return {
    rows,
    currentTotal,
    previousTotal,
    distributionAvailable: currentTotal !== null && currentTotal > 0,
  };
}

export function isZeroOnlySeries(points: TrendPoint[]) {
  const observed = points.filter(({ missingPeriod }) => !missingPeriod);
  return observed.length >= 2 && observed.every(({ value, metricIncluded }) =>
    metricIncluded !== false && value === 0,
  );
}

export function getTrendPresentation(points: TrendPoint[]): TrendPresentation {
  const observed = points.filter(({ value }) => value !== null).length;
  if (observed < 2) return "summary";

  const hasGap = points.some(({ value, missingPeriod, metricIncluded }) =>
    value === null || missingPeriod || metricIncluded === false,
  );
  return observed >= 3 && !hasGap ? "line" : "bars";
}

export function formatTrendTick(periodStart: string, missingPeriod = false) {
  const date = new Date(`${periodStart}T00:00:00Z`);
  const month = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" })
    .format(date)
    .replace(/\.$/, "");
  const year = periodStart.slice(2, 4);
  return `${month}/${year}${missingPeriod ? "*" : ""}`;
}

export function comparableResults(data: ReportDashboardData) {
  const counts = { positive: 0, negative: 0, neutral: 0 };
  for (const { metrics } of data.platforms) {
    for (const { comparison } of metrics) {
      if (comparison.variation === null) continue;
      if (comparison.state === "positive") counts.positive++;
      else if (comparison.state === "negative") counts.negative++;
      else if (comparison.state === "neutral" || comparison.state === "no_change") counts.neutral++;
    }
  }
  return counts;
}

export function comparisonChartGroups(metrics: ReportDashboardMetric[]) {
  const groups = new Map<ReportDashboardMetric["valueType"], ReportDashboardChartGroup>();
  const comparable = metrics.filter(({ currentValue, previousValue }) => currentValue !== null && previousValue !== null);
  for (const metric of comparable.slice(0, 6)) {
    let group = groups.get(metric.valueType);
    if (!group) {
      group = { valueType: metric.valueType, metrics: [] };
      groups.set(metric.valueType, group);
    }
    group.metrics.push(metric);
  }
  return [...groups.values()];
}

export function leadCountRanking(groups: ReportDashboardLeadSourceGroup[]) {
  const ranking = leadCountRows(groups).flatMap(({ id, name, currentValue }) =>
    currentValue !== null && Number.isInteger(currentValue) && currentValue >= 0
      ? [{ id, name, value: currentValue }]
      : [],
  );
  return ranking.length > 1 ? ranking.sort((a, b) => b.value - a.value) : [];
}

function monthIndex(period: string) {
  return Number(period.slice(0, 4)) * 12 + Number(period.slice(5, 7)) - 1;
}

export function buildMetricTrends(periods: ReportPeriod[]): MetricTrend[] {
  const ordered = [...periods].sort((a, b) => a.periodStart.localeCompare(b.periodStart));
  const series = new Map<string, { trend: Omit<MetricTrend, "points" | "presentation">; values: Map<string, number | null> }>();

  for (const { periodStart, data } of ordered) {
    const metricGroups = [
      ...data.platforms.map((group) => ({ ...group, kind: "platform" as const })),
      ...data.leadSourceGroups.map((group) => ({ ...group, kind: "lead" as const })),
    ];
    for (const group of metricGroups) {
      for (const metric of group.metrics) {
        const key = JSON.stringify([group.kind, group.slug, metric.slug, metric.name, metric.valueType]);
        let entry = series.get(key);
        if (!entry) {
          entry = {
            trend: { key, kind: group.kind, platform: group.name, platformSlug: group.slug, metric: metric.name, valueType: metric.valueType, decimalPlaces: metric.decimalPlaces },
            values: new Map(),
          };
          series.set(key, entry);
        }
        entry.trend.decimalPlaces = Math.max(entry.trend.decimalPlaces, metric.decimalPlaces);
        entry.values.set(periodStart, metric.currentValue);
      }
    }
  }

  return [...series.values()].flatMap(({ trend, values }) => {
    const available = [...values.values()].filter((value) => value !== null).length;
    if (available < 1) return [];

    const points = ordered.flatMap(({ periodStart }, index) => {
      const previous = ordered[index - 1];
      const gaps: TrendPoint[] = [];
      if (previous) {
        for (let month = monthIndex(previous.periodStart) + 1; month < monthIndex(periodStart); month++) {
          const year = Math.floor(month / 12);
          const monthNumber = (month % 12) + 1;
          const missingDate = `${year}-${String(monthNumber).padStart(2, "0")}-01`;
          gaps.push({
            label: `${formatReportPeriod(missingDate)} — mês fora deste consolidado`,
            tick: formatTrendTick(missingDate, true),
            value: null,
            missingPeriod: true,
            metricIncluded: false,
          });
        }
      }
      const point = {
        label: formatReportPeriod(periodStart),
        tick: formatTrendTick(periodStart),
        value: values.has(periodStart) ? values.get(periodStart) ?? null : null,
        metricIncluded: values.has(periodStart),
      };
      return [...gaps, point];
    });
    const presentation = getTrendPresentation(points);
    return [{ ...trend, points, presentation }];
  });
}

export function regularChartTicks(values: number[], includeZero: boolean, decimalPlaces: number) {
  const observed = values.filter(Number.isFinite);
  if (!observed.length) return [0, 1];
  let minimum = Math.min(...observed);
  let maximum = Math.max(...observed);
  if (includeZero) {
    minimum = Math.min(0, minimum);
    maximum = Math.max(0, maximum);
  }
  const precision = 10 ** -decimalPlaces;
  if (minimum === maximum) {
    const padding = Math.max(precision, Math.abs(minimum) / 5);
    maximum += padding;
    if (!includeZero) minimum -= padding;
  }
  const rawStep = Math.max(precision, (maximum - minimum) / 4);
  const magnitude = 10 ** Math.floor(Math.log10(rawStep));
  const unit = [1, 2, 5, 10].find((factor) => factor * magnitude >= rawStep) ?? 10;
  const step = unit * magnitude;
  const first = Math.floor(minimum / step);
  const last = Math.ceil(maximum / step);
  return Array.from({ length: last - first + 1 }, (_, index) => Number(((first + index) * step).toPrecision(12)));
}
