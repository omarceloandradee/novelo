import type { ComparisonResult } from "@/lib/reports/comparison";
import type {
  ComparisonMode,
  MetricValueType,
  PerformanceDirection,
  ReportStatus,
} from "@/types/database";

export type ReportDashboardSourceMetric = {
  key: string;
  name: string;
  slug: string;
  valueType: MetricValueType;
  performanceDirection: PerformanceDirection;
  comparisonMode: ComparisonMode;
  decimalPlaces: number;
  sortOrder: number;
  currentValue: number | null;
  previousValue: number | null;
};

export type ReportDashboardSource = {
  report: {
    id?: string;
    status: ReportStatus;
    periodStart: string;
    previousPeriodStart: string;
    previousReportExists: boolean;
  };
  client: {
    name: string;
    logoPath: string | null;
    primaryColor: string | null;
    website: string | null;
  };
  platforms: {
    key: string;
    name: string;
    slug: string;
    category: string;
    sortOrder: number;
    metrics: ReportDashboardSourceMetric[];
  }[];
  leadSources: {
    key: string;
    name: string;
    slug: string;
    sortOrder: number;
    currentValue: number | null;
    previousValue: number | null;
  }[];
};

export type ReportDashboardMetric = {
  id: string;
  name: string;
  slug: string;
  valueType: MetricValueType;
  decimalPlaces: number;
  currentValue: number | null;
  previousValue: number | null;
  comparison: ComparisonResult;
};

export type ReportDashboardChartGroup = {
  valueType: MetricValueType;
  metrics: ReportDashboardMetric[];
};

export type ReportDashboardPlatform = {
  id: string;
  name: string;
  slug: string;
  category: string;
  metrics: ReportDashboardMetric[];
  chartGroups: ReportDashboardChartGroup[];
};

export type ReportDashboardLeadSource = {
  id: string;
  name: string;
  slug: string;
  currentValue: number | null;
  previousValue: number | null;
  sharePercentage: number | null;
  comparison: ComparisonResult;
};

export type ReportDashboardOverview = {
  platformCount: number;
  metricTotal: number;
  metricFilled: number;
  positiveCount: number;
  negativeCount: number;
  neutralCount: number;
  noPreviousCount: number;
};

export type ReportDashboardData = {
  report: {
    id: string;
    status: ReportStatus;
    periodLabel: string;
    previousPeriodLabel: string;
    previousReportExists: boolean;
  };
  client: {
    name: string;
    logoUrl: string | null;
    accentColor: string | null;
    website: string | null;
  };
  overview: ReportDashboardOverview;
  platforms: ReportDashboardPlatform[];
  leadSources: ReportDashboardLeadSource[];
  leadTotal: number;
  filledLeadSourceCount: number;
};
