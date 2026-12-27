import assert from "node:assert/strict";
import test from "node:test";

import {
  chunkPrintItems,
  getPrintBarWidth,
  getPrintMetricColumns,
} from "@/lib/reports/print-layout";

test("chunkPrintItems mantém até doze KPIs juntos e divide plataformas maiores em páginas equilibradas", () => {
  assert.equal(chunkPrintItems(Array.from({ length: 12 }, (_, index) => index)).length, 1);
  assert.deepEqual(chunkPrintItems(Array.from({ length: 13 }, (_, index) => index)), [
    [0, 1, 2, 3, 4, 5, 6],
    [7, 8, 9, 10, 11, 12],
  ]);
});

test("helpers de impressão definem grid e barras de maneira previsível", () => {
  assert.equal(getPrintMetricColumns(6), 3);
  assert.equal(getPrintMetricColumns(7), 4);
  assert.equal(getPrintBarWidth(20, 40), 50);
  assert.equal(getPrintBarWidth(null, 40), 0);
  assert.equal(getPrintBarWidth(0, 0), 0);
});
