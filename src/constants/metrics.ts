import type {
  ComparisonMode,
  MetricValueType,
  PerformanceDirection,
} from "@/types/metric";

export const metricValueTypeLabels: Record<MetricValueType, string> = {
  integer: "Inteiro",
  number: "Número",
  decimal: "Decimal",
  percentage: "Porcentagem",
  currency: "Moeda",
};

export const performanceDirectionLabels: Record<PerformanceDirection, string> = {
  higher_is_better: "Maior é melhor",
  lower_is_better: "Menor é melhor",
  neutral: "Neutra",
};

export const comparisonModeLabels: Record<ComparisonMode, string> = {
  percentage: "Percentual",
  absolute: "Absoluta",
  none: "Sem comparação",
};

export const metricValueTypes = Object.entries(metricValueTypeLabels) as [
  MetricValueType,
  string,
][];
export const performanceDirections = Object.entries(
  performanceDirectionLabels,
) as [PerformanceDirection, string][];
export const comparisonModes = Object.entries(comparisonModeLabels) as [
  ComparisonMode,
  string,
][];

