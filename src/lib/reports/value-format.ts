import type { MetricValueType } from "@/types/database";
import type { ComparisonResult } from "@/lib/reports/comparison";

const integerFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 0,
});

function numberFormatter(decimalPlaces: number) {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  });
}

function currencyFormatter(decimalPlaces: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: decimalPlaces,
    maximumFractionDigits: decimalPlaces,
  });
}

export function parseBrazilianNumber(input: string): number | null {
  const normalized = input.trim();
  if (!normalized) return null;

  const validBrazilianNumber =
    /^[+-]?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/;
  if (!validBrazilianNumber.test(normalized)) return Number.NaN;

  const value = Number(normalized.replaceAll(".", "").replace(",", "."));
  return Number.isFinite(value) ? value : Number.NaN;
}

export function formatMetricValue(
  value: number | null,
  valueType: MetricValueType,
  decimalPlaces: number,
) {
  if (value === null) return "—";

  if (valueType === "integer") return integerFormatter.format(value);
  if (valueType === "currency") {
    return currencyFormatter(decimalPlaces).format(value);
  }

  const formatted = numberFormatter(decimalPlaces).format(value);
  return valueType === "percentage" ? `${formatted}%` : formatted;
}

export function formatEditableMetricValue(
  value: number | null,
  valueType: MetricValueType,
  decimalPlaces: number,
) {
  if (value === null) return "";
  if (valueType === "integer") return integerFormatter.format(value);
  return numberFormatter(decimalPlaces).format(value);
}

function withSign(value: number, formattedValue: string) {
  if (value > 0) return `+${formattedValue}`;
  return formattedValue;
}

export function formatComparisonValue(
  comparison: ComparisonResult,
  valueType: MetricValueType,
  decimalPlaces: number,
) {
  if (comparison.state === "not_filled") return "Não preenchido";
  if (comparison.state === "no_previous") {
    return "Sem dados do mês anterior";
  }
  if (comparison.kind === "none") return "Sem comparação";
  if (comparison.variation === null) return "—";

  if (comparison.kind === "percentage") {
    const formatted = numberFormatter(2).format(comparison.variation);
    return `${withSign(comparison.variation, formatted)}%`;
  }

  const formatted = formatMetricValue(
    Math.abs(comparison.variation),
    valueType,
    decimalPlaces,
  );
  const signed = comparison.variation < 0 ? `-${formatted}` : withSign(comparison.variation, formatted);

  if (comparison.kind === "absolute_from_zero" && valueType === "integer") {
    return `${signed} ocorrências`;
  }
  return signed;
}
