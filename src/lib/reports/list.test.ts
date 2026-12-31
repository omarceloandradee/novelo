import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { mapReportListItems } from "./list";

describe("mapReportListItems", () => {
  it("preserva status, ordem e contagens usando apenas os valores necessarios", () => {
    const reports = mapReportListItems([
      {
        id: "published-report",
        client_id: "client-1",
        client_name_snapshot: "Saron Cortinas",
        client_logo_url_snapshot: "client-1/logo.png",
        period_start: "2026-08-01",
        status: "published",
        created_at: "2026-08-02T10:00:00.000Z",
        report_platforms: [
          { report_metrics: [{ value: 12 }, { value: null }] },
          { report_metrics: [{ value: 0 }] },
        ],
        report_lead_sources: [{ value: 4 }, { value: null }],
        report_public_links: { token: "public-token", is_active: true, expires_at: null, revoked_at: null },
      },
      {
        id: "complete-report",
        client_id: "client-2",
        client_name_snapshot: "Cliente Dois",
        client_logo_url_snapshot: null,
        period_start: "2026-07-01",
        status: "complete",
        created_at: "2026-07-02T10:00:00.000Z",
        report_platforms: null,
        report_lead_sources: null,
        report_public_links: { token: "inactive-for-list", is_active: true, expires_at: null, revoked_at: null },
      },
      {
        id: "draft-report",
        client_id: "client-3",
        client_name_snapshot: "Cliente Tres",
        client_logo_url_snapshot: null,
        period_start: "2026-06-01",
        status: "draft",
        created_at: "2026-06-02T10:00:00.000Z",
        report_platforms: [],
        report_lead_sources: [],
        report_public_links: null,
      },
    ]);

    assert.deepEqual(
      reports.map((report) => report.id),
      ["published-report", "complete-report", "draft-report"],
    );
    assert.deepEqual(reports[0], {
      id: "published-report",
      client_id: "client-1",
      client_name_snapshot: "Saron Cortinas",
      client_logo_url_snapshot: "client-1/logo.png",
      period_start: "2026-08-01",
      status: "published",
      created_at: "2026-08-02T10:00:00.000Z",
      client: { id: "client-1", name: "Saron Cortinas" },
      platformCount: 2,
      metricTotal: 3,
      metricFilled: 2,
      leadSourceTotal: 2,
      leadSourceFilled: 1,
      publicToken: "public-token",
    });
    assert.equal(reports[1].publicToken, null);
    assert.equal(reports[2].publicToken, null);
  });
});
