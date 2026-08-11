import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  calculateComparison,
  interpretPerformance,
} from "./comparison";

const percentageComparison = (
  previousValue: number | null,
  currentValue: number | null,
) =>
  calculateComparison({
    currentValue,
    previousValue,
    comparisonMode: "percentage",
    performanceDirection: "higher_is_better",
  });

describe("calculateComparison", () => {
  it("calcula crescimento percentual de 100 para 130", () => {
    assert.deepEqual(percentageComparison(100, 130), {
      state: "positive",
      kind: "percentage",
      variation: 30,
    });
  });

  it("calcula queda percentual de 100 para 70", () => {
    assert.deepEqual(percentageComparison(100, 70), {
      state: "negative",
      kind: "percentage",
      variation: -30,
    });
  });

  it("trata zero para zero como sem variação", () => {
    assert.deepEqual(percentageComparison(0, 0), {
      state: "no_change",
      kind: "percentage",
      variation: 0,
    });
  });

  it("usa variação absoluta especial de zero para um valor positivo", () => {
    assert.deepEqual(percentageComparison(0, 12), {
      state: "positive",
      kind: "absolute_from_zero",
      variation: 12,
    });
  });

  it("calcula menos 100 por cento de 12 para zero", () => {
    assert.equal(percentageComparison(12, 0).variation, -100);
  });

  it("identifica ausência de dado anterior", () => {
    assert.equal(percentageComparison(null, 12).state, "no_previous");
  });

  it("identifica valor atual não preenchido", () => {
    assert.equal(percentageComparison(12, null).state, "not_filled");
  });

  it("calcula comparação absoluta", () => {
    const result = calculateComparison({
      previousValue: 20,
      currentValue: 32,
      comparisonMode: "absolute",
      performanceDirection: "higher_is_better",
    });
    assert.deepEqual(result, {
      state: "positive",
      kind: "absolute",
      variation: 12,
    });
  });

  it("não calcula quando o modo é none", () => {
    assert.deepEqual(
      calculateComparison({
        previousValue: 20,
        currentValue: 32,
        comparisonMode: "none",
        performanceDirection: "higher_is_better",
      }),
      { state: "neutral", kind: "none", variation: null },
    );
  });
});

describe("interpretPerformance", () => {
  it("considera aumento positivo quando higher_is_better", () => {
    assert.equal(interpretPerformance(10, "higher_is_better"), "positive");
  });

  it("considera queda positiva quando lower_is_better", () => {
    assert.equal(interpretPerformance(-10, "lower_is_better"), "positive");
    assert.equal(interpretPerformance(10, "lower_is_better"), "negative");
  });

  it("mantém direção neutra", () => {
    assert.equal(interpretPerformance(10, "neutral"), "neutral");
  });
});
