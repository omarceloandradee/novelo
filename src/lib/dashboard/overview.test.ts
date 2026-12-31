import assert from "node:assert/strict";
import test from "node:test";

import {
  buildDashboardOverview,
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
  assert.equal(formatReportActivity(1, "created"), "1 relatório no mês de referência");
  assert.equal(formatReportActivity(2, "created"), "2 relatórios no mês de referência");
  assert.equal(formatReportActivity(2, "completed"), "2 relatórios concluídos");
  assert.equal(formatReportActivity(3, "published"), "3 relatórios publicados");
});

test("normalizeMonthlyHistory retorna os seis meses, incluindo meses sem relatórios", () => {
  const range = getDashboardMonthRange(new Date(2026, 7, 8));
  const history = normalizeMonthlyHistory(
    [
      { period_start: "2026-01-01", status: "draft" },
      { period_start: "2026-03-01", status: "draft" },
      { period_start: "2026-08-01", status: "published" },
      { period_start: "2026-08-01", status: "complete" },
    ],
    range,
  );

  assert.equal(range.historyStart, "2026-03-01");
  assert.equal(history.length, 6);
  assert.deepEqual(history[0], { periodStart: "2026-03-01", totalReports: 1 });
  assert.deepEqual(history[4], { periodStart: "2026-07-01", totalReports: 0 });
  assert.deepEqual(history[5], { periodStart: "2026-08-01", totalReports: 2 });
});

test("normalizeMonthlyHistory representa seis meses vazios com zero relatórios", () => {
  const history = normalizeMonthlyHistory(
    [],
    getDashboardMonthRange(new Date(2026, 7, 8)),
  );

  assert.equal(history.length, 6);
  assert.deepEqual(
    history.map((month) => month.totalReports),
    [0, 0, 0, 0, 0, 0],
  );
});

test("buildDashboardOverview usa o mês de referência e preserva a carteira global", () => {
  const overview = buildDashboardOverview(
    [
      { period_start: "2026-10-01", status: "draft" },
      { period_start: "2027-01-01", status: "published" },
      { period_start: "2027-03-01", status: "draft" },
      { period_start: "2027-03-01", status: "complete" },
      { period_start: "2027-03-01", status: "published" },
    ],
    4,
    getDashboardMonthRange(new Date(2027, 2, 1, 12)),
  );

  assert.deepEqual(
    overview.monthlyHistory.map((month) => month.periodStart),
    [
      "2026-10-01",
      "2026-11-01",
      "2026-12-01",
      "2027-01-01",
      "2027-02-01",
      "2027-03-01",
    ],
  );
  assert.deepEqual(overview.monthlyHistory.map((month) => month.totalReports), [
    1, 0, 0, 1, 0, 3,
  ]);
  assert.deepEqual(overview.currentMonth, {
    periodStart: "2027-03-01",
    totalReports: 3,
    drafts: 1,
    completed: 2,
    published: 1,
    completionRate: 67,
  });
  assert.equal(overview.activeClients, 4);
});
