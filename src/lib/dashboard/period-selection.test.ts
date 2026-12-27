import assert from "node:assert/strict";
import test from "node:test";

import {
  compareDashboardPeriods,
  createDashboardPeriodDate,
  createDashboardPeriodHref,
  dashboardPeriodFromMonthValue,
  dashboardPeriodFromPeriodStart,
  dashboardPeriodToMonthValue,
  formatDashboardPeriod,
  getCurrentDashboardPeriod,
  parseDashboardPeriod,
} from "@/lib/dashboard/period-selection";

test("parseDashboardPeriod defaults to the current month and year", () => {
  const now = new Date(2026, 11, 9, 12);

  assert.deepEqual(parseDashboardPeriod({}, now), { month: 12, year: 2026 });
  assert.deepEqual(getCurrentDashboardPeriod(now), { month: 12, year: 2026 });
});

test("parseDashboardPeriod accepts a valid month and year", () => {
  assert.deepEqual(
    parseDashboardPeriod({ month: "3", year: "2027" }),
    { month: 3, year: 2027 },
  );
});

test("parseDashboardPeriod safely falls back for invalid or repeated parameters", () => {
  const now = new Date(2026, 11, 9, 12);
  const current = { month: 12, year: 2026 };

  assert.deepEqual(parseDashboardPeriod({ month: "0", year: "2027" }, now), current);
  assert.deepEqual(parseDashboardPeriod({ month: "13", year: "2027" }, now), current);
  assert.deepEqual(parseDashboardPeriod({ month: "3" }, now), current);
  assert.deepEqual(parseDashboardPeriod({ month: ["3", "4"], year: "2027" }, now), current);
  assert.deepEqual(parseDashboardPeriod({ month: "3", year: "20x7" }, now), current);
  assert.deepEqual(parseDashboardPeriod({ month: "3", year: "1899" }, now), current);
  assert.deepEqual(parseDashboardPeriod({ month: "3", year: "10000" }, now), current);
});

test("dashboard periods preserve December-to-January ordering", () => {
  const december = { month: 12, year: 2026 };
  const january = { month: 1, year: 2027 };

  assert.equal(compareDashboardPeriods(december, january), -1);
  assert.equal(compareDashboardPeriods(january, december), 1);
  assert.equal(formatDashboardPeriod(january), "Janeiro de 2027");
  assert.equal(createDashboardPeriodDate(january).getMonth(), 0);
  assert.equal(createDashboardPeriodDate(january).getFullYear(), 2027);
});

test("dashboard period links and chart points use the same month and year", () => {
  assert.equal(
    createDashboardPeriodHref({ month: 10, year: 2026 }),
    "/dashboard?month=10&year=2026",
  );
  assert.deepEqual(dashboardPeriodFromPeriodStart("2026-10-01"), {
    month: 10,
    year: 2026,
  });
  assert.deepEqual(dashboardPeriodFromPeriodStart("2026-11-01"), {
    month: 11,
    year: 2026,
  });
  assert.deepEqual(dashboardPeriodFromPeriodStart("2027-01-01"), {
    month: 1,
    year: 2027,
  });
});

test("dashboard period parser rejects malformed chart periods", () => {
  assert.equal(dashboardPeriodFromPeriodStart("2026-00-01"), null);
  assert.equal(dashboardPeriodFromPeriodStart("2026-13-01"), null);
  assert.equal(dashboardPeriodFromPeriodStart("1899-12-01"), null);
  assert.equal(dashboardPeriodFromPeriodStart("2026-10-02"), null);
  assert.equal(dashboardPeriodFromPeriodStart("2026-1-01"), null);
});

test("report month values retain the YYYY-MM form contract", () => {
  assert.deepEqual(dashboardPeriodFromMonthValue("2026-12"), {
    month: 12,
    year: 2026,
  });
  assert.equal(
    dashboardPeriodToMonthValue({ month: 3, year: 2027 }),
    "2027-03",
  );
  assert.equal(dashboardPeriodFromMonthValue("2026-00"), null);
  assert.equal(dashboardPeriodFromMonthValue("2026-13"), null);
  assert.equal(dashboardPeriodFromMonthValue("26-03"), null);
});
