import type {
  ComparisonMode,
  ConsolidatedReportStatus,
  Database,
  MetricValueType,
  PerformanceDirection,
} from "@/types/database";
import type { ReportDashboardData } from "@/types/report-dashboard";

export type ConsolidatedReport =
  Database["public"]["Tables"]["consolidated_reports"]["Row"];
export type ConsolidatedReportItem =
  Database["public"]["Tables"]["consolidated_report_items"]["Row"];
export type ConsolidatedReportPublicLink =
  Database["public"]["Tables"]["consolidated_report_public_links"]["Row"];

export type { ConsolidatedReportStatus };

export type ConsolidatedPublishedClientSnapshot = {
  name: string;
  logoPath: string | null;
  primaryColor: string | null;
  website: string | null;
};

export type ConsolidatedPublishedMetric = {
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

export type ConsolidatedPublishedPlatform = {
  key: string;
  name: string;
  slug: string;
  category: string;
  sortOrder: number;
  metrics: ConsolidatedPublishedMetric[];
};

export type ConsolidatedPublishedLeadSourceV1 = {
  key: string;
  name: string;
  slug: string;
  sortOrder: number;
  currentValue: number | null;
  previousValue: number | null;
  valueType?: MetricValueType;
  performanceDirection?: PerformanceDirection;
  comparisonMode?: ComparisonMode;
  decimalPlaces?: number;
};

/** Kept as the legacy flat shape for callers that predate grouped lead sources. */
export type ConsolidatedPublishedLeadSource = ConsolidatedPublishedLeadSourceV1;

export type ConsolidatedPublishedReportV1 = {
  periodStart: string;
  previousPeriodStart: string;
  previousReportExists: boolean;
  client: ConsolidatedPublishedClientSnapshot;
  platforms: ConsolidatedPublishedPlatform[];
  leadSources: ConsolidatedPublishedLeadSourceV1[];
};

export type ConsolidatedPublishedLeadSourceV2 = {
  key: string;
  name: string;
  slug: string;
  sortOrder: number;
  metrics: ConsolidatedPublishedMetric[];
};

export type ConsolidatedPublishedReportV2 = {
  periodStart: string;
  previousPeriodStart: string;
  previousReportExists: boolean;
  client: ConsolidatedPublishedClientSnapshot;
  platforms: ConsolidatedPublishedPlatform[];
  leadSources: ConsolidatedPublishedLeadSourceV2[];
};

export type ConsolidatedPublishedPayloadV1 = {
  version: 1;
  title: string;
  client: ConsolidatedPublishedClientSnapshot;
  periodRange: {
    start: string;
    end: string;
  };
  includedPeriods: string[];
  reports: ConsolidatedPublishedReportV1[];
};

export type ConsolidatedPublishedPayloadV2 = {
  version: 2;
  title: string;
  client: ConsolidatedPublishedClientSnapshot;
  periodRange: {
    start: string;
    end: string;
  };
  includedPeriods: string[];
  reports: ConsolidatedPublishedReportV2[];
};

export type ConsolidatedPublishedPayload =
  | ConsolidatedPublishedPayloadV1
  | ConsolidatedPublishedPayloadV2;

export type ConsolidatedReportPeriod = {
  id: string;
  periodStart: string;
  status: Database["public"]["Tables"]["reports"]["Row"]["status"];
  allowUnpublishedPreviousComparison: boolean;
  clientNameSnapshot: string;
  clientLogoUrlSnapshot: string | null;
  clientPrimaryColorSnapshot: string | null;
  clientWebsiteSnapshot: string | null;
};

export type ConsolidatedReportListItem = {
  id: string;
  title: string;
  status: ConsolidatedReportStatus;
  clientId: string;
  clientName: string;
  clientLogoPath: string | null;
  periodStarts: string[];
  updatedAt: string;
};

export type ConsolidatedReportFilters = {
  clientId?: string;
  year?: number;
  status?: ConsolidatedReportStatus;
};

export type ConsolidatedReportDetails = ConsolidatedReport & {
  periods: ConsolidatedReportPeriod[];
};

export type AvailableConsolidatedReport = Pick<
  ConsolidatedReportPeriod,
  "id" | "periodStart" | "status"
>;

export type ConsolidatedPreviewData = {
  consolidated: ConsolidatedReportDetails;
  reports: {
    period: ConsolidatedReportPeriod;
    dashboardData: ReportDashboardData;
  }[];
};
