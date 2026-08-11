import type { Platform } from "@/types/client";
import type {
  ComparisonMode,
  Database,
  MetricValueType,
  PerformanceDirection,
} from "@/types/database";

export type MetricTemplate =
  Database["public"]["Tables"]["metric_templates"]["Row"];
export type ClientMetric =
  Database["public"]["Tables"]["client_metrics"]["Row"];

export type ClientMetricGroup = {
  clientPlatformId: string;
  platform: Platform;
  metrics: ClientMetric[];
};

export type MetricFormValues = {
  name: string;
  valueType: MetricValueType;
  performanceDirection: PerformanceDirection;
  comparisonMode: ComparisonMode;
  decimalPlaces: number;
};

export type { ComparisonMode, MetricValueType, PerformanceDirection };

