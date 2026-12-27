import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { calculateComparison } from "./comparison";
import {
  buildReportDashboardData,
  calculateLeadShare,
  normalizeReportAccent,
  prepareMetricChartGroups,
} from "./dashboard";
import type {
  ReportEditorData,
  ReportMetric,
  ReportPlatformSnapshot,
} from "../../types/report";
import type { ReportDashboardMetric } from "../../types/report-dashboard";

function metric(
  id: string,
  value: number | null,
  sortOrder: number,
): ReportMetric {
  return {
    id,
    report_platform_id: "10000000-0000-4000-8000-000000000001",
    client_id: "40000000-0000-4000-8000-000000000001",
    client_platform_id: null,
    client_metric_id: null,
    name: `Métrica ${sortOrder}`,
    slug: `metrica-${sortOrder}`,
    value_type: "integer",
    performance_direction: "higher_is_better",
    comparison_mode: "percentage",
    decimal_places: 0,
    sort_order: sortOrder,
    value,
    created_at: "2026-08-01T00:00:00Z",
    updated_at: "2026-08-01T00:00:00Z",
  };
}

function dashboardMetric(
  id: string,
  valueType: ReportDashboardMetric["valueType"],
): ReportDashboardMetric {
  return {
    id,
    name: id,
    slug: id,
    valueType,
    decimalPlaces: 0,
    currentValue: 20,
    previousValue: 10,
    comparison: calculateComparison({
      currentValue: 20,
      previousValue: 10,
      comparisonMode: "percentage",
      performanceDirection: "higher_is_better",
    }),
  };
}

function editorFixture(): ReportEditorData {
  const platform: ReportPlatformSnapshot = {
    id: "10000000-0000-4000-8000-000000000001",
    report_id: "20000000-0000-4000-8000-000000000001",
    client_id: "40000000-0000-4000-8000-000000000001",
    client_platform_id: null,
    platform_id: null,
    platform_name: "Instagram",
    platform_slug: "instagram",
    category: "social",
    sort_order: 1,
    created_at: "2026-08-01T00:00:00Z",
    metrics: [
      metric("30000000-0000-4000-8000-000000000001", 130, 1),
      metric("30000000-0000-4000-8000-000000000002", 70, 2),
      metric("30000000-0000-4000-8000-000000000003", 100, 3),
      metric("30000000-0000-4000-8000-000000000004", 5, 4),
      metric("30000000-0000-4000-8000-000000000005", null, 5),
    ],
  };

  return {
    report: {
      id: "20000000-0000-4000-8000-000000000001",
      client_id: "40000000-0000-4000-8000-000000000001",
      client_name_snapshot: "Cliente Histórico",
      client_logo_url_snapshot: "cliente/logo-antiga.png",
      client_primary_color_snapshot: "#654321",
      client_website_snapshot: "https://historico.example.com",
      allow_unpublished_previous_comparison: false,
      period_start: "2026-08-01",
      status: "complete",
      created_at: "2026-08-01T00:00:00Z",
      updated_at: "2026-08-01T00:00:00Z",
      client: {
        id: "40000000-0000-4000-8000-000000000001",
        name: "Cliente Teste",
        logo_url: null,
        primary_color: "#123456",
      },
      platforms: [platform],
      leadSources: [
        {
          id: "50000000-0000-4000-8000-000000000001",
          report_id: "20000000-0000-4000-8000-000000000001",
          client_id: "40000000-0000-4000-8000-000000000001",
          client_lead_source_id: null,
          name: "WhatsApp",
          slug: "whatsapp",
          value_type: "integer",
          performance_direction: "higher_is_better",
          comparison_mode: "percentage",
          decimal_places: 0,
          sort_order: 1,
          value: 30,
          created_at: "2026-08-01T00:00:00Z",
          metrics: [],
        },
        {
          id: "50000000-0000-4000-8000-000000000002",
          report_id: "20000000-0000-4000-8000-000000000001",
          client_id: "40000000-0000-4000-8000-000000000001",
          client_lead_source_id: null,
          name: "E-mail",
          slug: "email",
          value_type: "integer",
          performance_direction: "higher_is_better",
          comparison_mode: "percentage",
          decimal_places: 0,
          sort_order: 2,
          value: 8,
          created_at: "2026-08-01T00:00:00Z",
          metrics: [],
        },
      ],
    },
    previousPeriodStart: "2026-07-01",
    previousReportExists: true,
    previousMetricValues: {
      "30000000-0000-4000-8000-000000000001": 100,
      "30000000-0000-4000-8000-000000000002": 100,
      "30000000-0000-4000-8000-000000000003": 100,
      "30000000-0000-4000-8000-000000000004": null,
      "30000000-0000-4000-8000-000000000005": 12,
    },
    previousLeadSourceValues: {
      "50000000-0000-4000-8000-000000000001": 20,
      "50000000-0000-4000-8000-000000000002": 10,
    },
  };
}

describe("buildReportDashboardData", () => {
  it("calcula resumo, total e participação das origens", () => {
    const dashboard = buildReportDashboardData(editorFixture(), null);

    assert.deepEqual(dashboard.overview, {
      platformCount: 1,
      metricTotal: 5,
      metricFilled: 4,
      positiveCount: 1,
      negativeCount: 1,
      neutralCount: 1,
      noPreviousCount: 1,
    });
    assert.equal(dashboard.leadTotal, 38);
    assert.equal(dashboard.leadSources[0].sharePercentage, (30 / 38) * 100);
    assert.equal(dashboard.leadSources[1].sharePercentage, (8 / 38) * 100);
    assert.equal(dashboard.client.name, "Cliente Histórico");
    assert.equal(dashboard.client.accentColor, "#654321");
    assert.equal(dashboard.client.website, "https://historico.example.com");
  });
});

describe("prepareMetricChartGroups", () => {
  it("separa unidades incompatíveis e ignora grupos com uma única métrica", () => {
    const groups = prepareMetricChartGroups([
      dashboardMetric("impressions", "integer"),
      dashboardMetric("clicks", "integer"),
      dashboardMetric("investment", "currency"),
      dashboardMetric("cpc", "currency"),
      dashboardMetric("ctr", "percentage"),
    ]);

    assert.deepEqual(
      groups.map((group) => [group.valueType, group.metrics.length]),
      [
        ["integer", 2],
        ["currency", 2],
      ],
    );
  });
});

describe("normalizeReportAccent", () => {
  it("aceita somente cores hexadecimais completas", () => {
    assert.equal(normalizeReportAccent("#00bbc8"), "#00BBC8");
    assert.equal(normalizeReportAccent("red"), null);
    assert.equal(normalizeReportAccent(null), null);
  });
});

describe("calculateLeadShare", () => {
  it("não divide por zero", () => {
    assert.equal(calculateLeadShare(0, 0), null);
    assert.equal(calculateLeadShare(30, 38), (30 / 38) * 100);
  });
});
