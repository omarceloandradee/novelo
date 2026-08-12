import type { Client } from "@/types/client";
import type { Database, ReportStatus } from "@/types/database";

export type Report = Database["public"]["Tables"]["reports"]["Row"];
export type ReportPlatform =
  Database["public"]["Tables"]["report_platforms"]["Row"];
export type ReportMetric =
  Database["public"]["Tables"]["report_metrics"]["Row"];
export type ClientLeadSourceMetric =
  Database["public"]["Tables"]["client_lead_source_metrics"]["Row"];
export type ClientLeadSource =
  Database["public"]["Tables"]["client_lead_sources"]["Row"];
export type ClientLeadSourceWithMetrics = ClientLeadSource & {
  metrics: ClientLeadSourceMetric[];
};

export type ReportLeadSourceMetric =
  Database["public"]["Tables"]["report_lead_source_metrics"]["Row"];
export type ReportLeadSource =
  Database["public"]["Tables"]["report_lead_sources"]["Row"] & {
    metrics: ReportLeadSourceMetric[];
  };
export type ReportPublicLink =
  Database["public"]["Tables"]["report_public_links"]["Row"];

export type ReportListItem = Pick<
  Report,
  | "id"
  | "client_id"
  | "client_name_snapshot"
  | "client_logo_url_snapshot"
  | "period_start"
  | "status"
  | "created_at"
> & {
  client: Pick<Client, "id" | "name">;
  platformCount: number;
  metricTotal: number;
  metricFilled: number;
  leadSourceTotal: number;
  leadSourceFilled: number;
  publicToken: string | null;
};

export type ReportPlatformSnapshot = ReportPlatform & {
  metrics: ReportMetric[];
};

export type ReportDetails = Report & {
  client: Pick<Client, "id" | "name" | "logo_url" | "primary_color">;
  platforms: ReportPlatformSnapshot[];
  leadSources: ReportLeadSource[];
};

export type ReportEditorData = {
  report: ReportDetails;
  previousPeriodStart: string;
  previousReportExists: boolean;
  previousMetricValues: Record<string, number | null>;
  previousLeadSourceValues: Record<string, number | null>;
};

export type SavedReportProgress = {
  status: ReportStatus;
  metricTotal: number;
  metricFilled: number;
  leadSourceTotal: number;
  leadSourceFilled: number;
};

export type ReportFilters = {
  clientId?: string;
  year?: number;
  status?: ReportStatus;
};

export type { ReportStatus };
