import assert from "node:assert/strict";
import test from "node:test";

import { filterConsolidatedReports } from "@/lib/consolidated-reports/filters";
import type { ConsolidatedReportListItem } from "@/types/consolidated-report";

const reports: ConsolidatedReportListItem[] = [
  {
    id: "multi-year",
    title: "Fechamento anual",
    status: "published",
    clientId: "client-1",
    clientName: "Cliente Um",
    clientLogoPath: null,
    periodStarts: ["2026-11-01", "2026-12-01", "2027-01-01"],
    updatedAt: "2027-01-15T00:00:00.000Z",
  },
  {
    id: "draft",
    title: "Consolidado em rascunho",
    status: "draft",
    clientId: "client-2",
    clientName: "Cliente Dois",
    clientLogoPath: null,
    periodStarts: ["2027-02-01"],
    updatedAt: "2027-02-15T00:00:00.000Z",
  },
];

test("consolidated year filter matches any included month across year boundaries", () => {
  assert.deepEqual(
    filterConsolidatedReports(reports, { year: 2026 }).map(({ id }) => id),
    ["multi-year"],
  );
  assert.deepEqual(
    filterConsolidatedReports(reports, { year: 2027 }).map(({ id }) => id),
    ["multi-year", "draft"],
  );
});

test("consolidated filters combine client, status, and reference year", () => {
  assert.deepEqual(
    filterConsolidatedReports(reports, {
      clientId: "client-1",
      status: "published",
      year: 2027,
    }).map(({ id }) => id),
    ["multi-year"],
  );
  assert.deepEqual(
    filterConsolidatedReports(reports, {
      clientId: "client-2",
      status: "published",
    }),
    [],
  );
});
