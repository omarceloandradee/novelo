import type {
  ComparisonMode,
  PerformanceDirection,
} from "@/types/database";

export type ComparisonState =
  | "positive"
  | "negative"
  | "neutral"
  | "no_change"
  | "no_previous"
  | "not_filled";

export type ComparisonKind =
  | "percentage"
  | "absolute"
  | "absolute_from_zero"
  | "none";

export type ComparisonResult = {
  state: ComparisonState;
  kind: ComparisonKind;
  variation: number | null;
};

type ComparisonInput = {
  currentValue: number | null;
  previousValue: number | null;
  comparisonMode: ComparisonMode;
  performanceDirection: PerformanceDirection;
};

export function interpretPerformance(
  variation: number,
  direction: PerformanceDirection,
): ComparisonState {
  if (variation === 0) return "no_change";
  if (direction === "neutral") return "neutral";

  const improved =
    direction === "higher_is_better" ? variation > 0 : variation < 0;
  return improved ? "positive" : "negative";
}

export function calculateComparison({
  currentValue,
  previousValue,
  comparisonMode,
  performanceDirection,
}: ComparisonInput): ComparisonResult {
  if (currentValue === null) {
    return { state: "not_filled", kind: comparisonMode, variation: null };
  }

  if (comparisonMode === "none") {
    return { state: "neutral", kind: "none", variation: null };
  }

  if (previousValue === null) {
    return { state: "no_previous", kind: comparisonMode, variation: null };
  }

  if (comparisonMode === "absolute") {
    const variation = currentValue - previousValue;
    return {
      state: interpretPerformance(variation, performanceDirection),
      kind: "absolute",
      variation,
    };
  }

  if (previousValue === 0) {
    if (currentValue === 0) {
      return { state: "no_change", kind: "percentage", variation: 0 };
    }

    return {
      state: interpretPerformance(currentValue, performanceDirection),
      kind: "absolute_from_zero",
      variation: currentValue,
    };
  }

  const variation = ((currentValue - previousValue) / previousValue) * 100;
  return {
    state: interpretPerformance(variation, performanceDirection),
    kind: "percentage",
    variation,
  };
}
