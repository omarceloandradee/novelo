import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateCompletionRate,
  formatReportActivity,
  getDashboardMonthRange,
  normalizeMonthlyHistory,
} from "@/lib/dashboard/overview";

test("calculateCompletionRate evita divisão por zero e arredonda o resultado", () => {
  assert.equal(calculateCompletionRate(0, 0), 0);
  assert.equal(calculateCompletionRate(3, 2), 67);
});

test("formatReportActivity usa singular e plural em português", () => {
  assert.equal(formatReportActivity(1, "created"), "1 relatório criado");
  assert.equal(formatReportActivity(2, "completed"), "2 relatórios concluídos");
  assert.equal(formatReportActivity(3, "published"), "3 relatórios publicados");
});

test("normalizeMonthlyHistory retorna os oito meses, incluindo meses sem relatórios", () => {
  const range = getDashboardMonthRange(new Date(2026, 7, 8));
  const history = normalizeMonthlyHistory(
    [
      { period_start: "2026-01-01", status: "draft" },
      { period_start: "2026-08-01", status: "published" },
      { period_start: "2026-08-01", status: "complete" },
    ],
    range,
  );

  assert.equal(history.length, 8);
  assert.deepEqual(history[0], { periodStart: "2026-01-01", totalReports: 1 });
  assert.deepEqual(history[6], { periodStart: "2026-07-01", totalReports: 0 });
  assert.deepEqual(history[7], { periodStart: "2026-08-01", totalReports: 2 });
});
