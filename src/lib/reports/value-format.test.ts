import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  formatMetricValue,
  parseBrazilianNumber,
} from "./value-format";

describe("parseBrazilianNumber", () => {
  it("aceita inteiros e separadores brasileiros", () => {
    assert.equal(parseBrazilianNumber("1992"), 1992);
    assert.equal(parseBrazilianNumber("1.992"), 1992);
    assert.equal(parseBrazilianNumber("1,37"), 1.37);
    assert.equal(parseBrazilianNumber("2.650,00"), 2650);
  });

  it("trata campo vazio como null e rejeita entradas inválidas", () => {
    assert.equal(parseBrazilianNumber("  "), null);
    assert.equal(Number.isNaN(parseBrazilianNumber("1.2.3")), true);
    assert.equal(Number.isNaN(parseBrazilianNumber("Infinity")), true);
  });
});

describe("formatMetricValue", () => {
  it("formata tipos no padrão pt-BR", () => {
    assert.equal(formatMetricValue(1992, "integer", 0), "1.992");
    assert.equal(formatMetricValue(1.37, "decimal", 2), "1,37");
    assert.equal(formatMetricValue(5.64, "percentage", 2), "5,64%");
    assert.match(formatMetricValue(2650, "currency", 2), /2\.650,00/);
  });
});
