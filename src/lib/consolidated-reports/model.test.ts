import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createConsolidatedAnchorPrefix,
  getUnavailableSelectedPeriods,
  mapConsolidatedReportListItems,
  sortConsolidatedPeriods,
} from "./model";

describe("consolidated report model", () => {
  it("ordena períodos cronologicamente, inclusive meses não contíguos", () => {
    const periods = sortConsolidatedPeriods([
      { periodStart: "2026-06-01" },
      { periodStart: "2026-01-01" },
      { periodStart: "2026-03-01" },
    ]);

    assert.deepEqual(periods.map((period) => period.periodStart), [
      "2026-01-01",
      "2026-03-01",
      "2026-06-01",
    ]);
  });

  it("mantém a lista de consolidados ordenada por período, não pela seleção", () => {
    const [report] = mapConsolidatedReportListItems([
      {
        id: "consolidated-1",
        title: "Marketing",
        status: "draft",
        clientId: "client-1",
        clientName: "IAG",
        clientLogoPath: "iag/logo.png",
        updatedAt: "2026-06-02T10:00:00.000Z",
        periods: [
          { periodStart: "2026-06-01" },
          { periodStart: "2026-04-01" },
          { periodStart: "2026-05-01" },
        ],
      },
    ]);

    assert.deepEqual(report.periodStarts, [
      "2026-04-01",
      "2026-05-01",
      "2026-06-01",
    ]);
  });

  it("gera âncoras distintas para meses repetidos em uma única preview", () => {
    assert.notEqual(
      createConsolidatedAnchorPrefix("2026-06-01", 0),
      createConsolidatedAnchorPrefix("2026-06-01", 1),
    );
  });

  it("mantém períodos salvos que deixaram de ser publicados visíveis para revisão", () => {
    const unavailable = getUnavailableSelectedPeriods([
      {
        id: "published",
        periodStart: "2026-05-01",
        status: "published",
        allowUnpublishedPreviousComparison: false,
        clientNameSnapshot: "IAG",
        clientLogoUrlSnapshot: null,
        clientPrimaryColorSnapshot: null,
        clientWebsiteSnapshot: null,
      },
      {
        id: "complete",
        periodStart: "2026-06-01",
        status: "complete",
        allowUnpublishedPreviousComparison: false,
        clientNameSnapshot: "IAG",
        clientLogoUrlSnapshot: null,
        clientPrimaryColorSnapshot: null,
        clientWebsiteSnapshot: null,
      },
    ]);

    assert.deepEqual(unavailable.map((period) => period.id), ["complete"]);
  });
});
