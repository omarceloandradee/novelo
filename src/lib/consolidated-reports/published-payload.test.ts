import assert from "node:assert/strict";
import test from "node:test";

import {
  buildConsolidatedPublishedDashboardData,
  createConsolidatedPublishedDashboardSource,
} from "@/lib/consolidated-reports/published-payload";
import type { ConsolidatedPublishedReportV1 } from "@/types/consolidated-report";

const report: ConsolidatedPublishedReportV1 = {
  periodStart: "2026-06-01",
  previousPeriodStart: "2026-05-01",
  previousReportExists: true,
  client: {
    name: "Cliente histórico",
    logoPath: "clients/historico/logo.png",
    primaryColor: "#6D28D9",
    website: "https://cliente.example.com",
  },
  platforms: [
    {
      key: "instagram",
      name: "Instagram",
      slug: "instagram",
      category: "social",
      sortOrder: 1,
      metrics: [
        {
          key: "followers",
          name: "Seguidores",
          slug: "followers",
          valueType: "integer",
          performanceDirection: "higher_is_better",
          comparisonMode: "percentage",
          decimalPlaces: 0,
          sortOrder: 1,
          currentValue: 1200,
          previousValue: 1100,
        },
        {
          key: "engagement",
          name: "Engajamento",
          slug: "engagement",
          valueType: "percentage",
          performanceDirection: "higher_is_better",
          comparisonMode: "absolute",
          decimalPlaces: 2,
          sortOrder: 2,
          currentValue: null,
          previousValue: null,
        },
      ],
    },
  ],
  leadSources: [
    {
      key: "organic",
      name: "Orgânico",
      slug: "organic",
      sortOrder: 1,
      currentValue: 32,
      previousValue: 29,
    },
  ],
};

test("adapter preserva o snapshot mensal e usa chaves públicas determinísticas", () => {
  const source = createConsolidatedPublishedDashboardSource(report);

  assert.equal(source.report.status, "published");
  assert.equal(source.client.logoPath, "clients/historico/logo.png");
  assert.equal(source.platforms[0].key, "published-2026-06-01-instagram");
  assert.equal(
    source.platforms[0].metrics[0].key,
    "published-2026-06-01-instagram-followers",
  );
  assert.equal(source.leadSources[0].key, "published-2026-06-01-organic");
  assert.equal(source.platforms[0].metrics[1].currentValue, null);
  assert.equal(source.platforms[0].metrics[1].previousValue, null);
  assert.deepEqual(Object.keys(source.report).sort(), [
    "id",
    "periodStart",
    "previousPeriodStart",
    "previousReportExists",
    "status",
  ]);
});

test("adapter reutiliza o view model mensal para comparativos, formato e gráficos", () => {
  const data = buildConsolidatedPublishedDashboardData(
    report,
    "https://storage.example.com/logo.png",
  );

  assert.equal(data.client.logoUrl, "https://storage.example.com/logo.png");
  assert.equal(data.client.name, "Cliente histórico");
  assert.equal(data.platforms[0].metrics[0].currentValue, 1200);
  assert.equal(data.platforms[0].metrics[0].previousValue, 1100);
  assert.equal(data.platforms[0].metrics[1].currentValue, null);
  assert.equal(data.leadSources[0].previousValue, 29);
  assert.equal(data.platforms[0].metrics[0].comparison.state, "positive");
});
