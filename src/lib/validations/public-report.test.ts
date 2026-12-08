import assert from "node:assert/strict";
import test from "node:test";

import { parsePublicReportPayload } from "./public-report";

function groupedPayload(previousReportExists: boolean, previousValue: number | null) {
  return {
    report: { status: "published", periodStart: "2025-02-01", previousPeriodStart: "2025-01-01", previousReportExists },
    client: { name: "Cliente sintético", logoPath: null, primaryColor: null, website: null },
    platforms: [],
    leadSources: [{
      key: "group",
      name: "Origem sintética",
      slug: "group",
      sortOrder: 10,
      metrics: [{
        key: "leads",
        name: "Leads",
        slug: "leads",
        valueType: "integer",
        performanceDirection: "higher_is_better",
        comparisonMode: "percentage",
        decimalPlaces: 0,
        sortOrder: 10,
        currentValue: 12,
        previousValue,
      }],
    }],
  };
}

test("aceita grupos de origens quando não há mês anterior permitido", () => {
  const payload = groupedPayload(false, null);
  assert.deepEqual(parsePublicReportPayload(payload), payload);
});

test("recusa valores anteriores em grupos quando o período não foi autorizado", () => {
  assert.equal(parsePublicReportPayload(groupedPayload(false, 8)), null);
});

test("preserva valores autorizados, sem propagar dados administrativos ao modelo público", () => {
  const payload = groupedPayload(true, 8);
  const parsed = parsePublicReportPayload({
    ...payload,
    report: { ...payload.report, id: "internal-id" },
    client: { ...payload.client, accountOwner: "internal-owner" },
    internalNotes: "synthetic fixture",
  });
  assert.deepEqual(parsed, payload);
});
