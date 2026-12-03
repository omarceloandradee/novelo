import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  buildConsolidatedPublishedDashboardData,
  createConsolidatedPublishedDashboardSource,
} from "@/lib/consolidated-reports/published-payload";
import { loadPublicConsolidatedPublishedPayload } from "@/lib/consolidated-reports/public-payload";
import { ReportPrintLayout } from "@/components/reports/print/report-print-layout";
import type {
  ConsolidatedPublishedPayloadV2,
  ConsolidatedPublishedReportV1,
  ConsolidatedPublishedReportV2,
} from "@/types/consolidated-report";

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

function publishedMetric(
  key: string,
  name: string,
  slug: string,
  sortOrder: number,
  currentValue: number,
  previousValue: number,
) {
  return {
    key,
    name,
    slug,
    valueType: "integer" as const,
    performanceDirection: "higher_is_better" as const,
    comparisonMode: "percentage" as const,
    decimalPlaces: 0,
    sortOrder,
    currentValue,
    previousValue,
  };
}

const groupedReport: ConsolidatedPublishedReportV2 = {
  ...report,
  leadSources: [
    {
      key: "email",
      name: "E-mail",
      slug: "email",
      sortOrder: 1,
      metrics: [
        publishedMetric("newsletter", "Newsletter", "leads", 1, 32, 29),
        publishedMetric("automation", "Automação", "subscribers", 2, 12, 10),
      ],
    },
    {
      key: "crm",
      name: "CRM",
      slug: "crm",
      sortOrder: 2,
      metrics: [publishedMetric("contacts", "Contatos", "leads", 1, 18, 16)],
    },
  ],
};

function createV2Payload(): ConsolidatedPublishedPayloadV2 {
  const followingReport: ConsolidatedPublishedReportV2 = {
    ...groupedReport,
    periodStart: "2026-07-01",
    previousPeriodStart: "2026-06-01",
    leadSources: [],
  };

  return {
    version: 2,
    title: "Relatório consolidado de marketing",
    client: groupedReport.client,
    periodRange: { start: "2026-06-01", end: "2026-07-01" },
    includedPeriods: ["2026-06-01", "2026-07-01"],
    reports: [groupedReport, followingReport],
  };
}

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

test("adapter V2 preserva origens agrupadas e valores de cada métrica", () => {
  const source = createConsolidatedPublishedDashboardSource(groupedReport);
  const data = buildConsolidatedPublishedDashboardData(
    groupedReport,
    "https://storage.example.com/logo.png",
  );

  assert.equal(source.leadSources.length, 2);
  assert.equal(data.leadSourceGroups[0].name, "E-mail");
  assert.deepEqual(
    data.leadSourceGroups[0].metrics.map((metric) => [
      metric.name,
      metric.currentValue,
      metric.previousValue,
    ]),
    [
      ["Newsletter", 32, 29],
      ["Automação", 12, 10],
    ],
  );
  assert.equal(data.leadSourceGroups[1].metrics[0].slug, "leads");
  assert.notEqual(
    data.leadSourceGroups[0].metrics[0].id,
    data.leadSourceGroups[1].metrics[0].id,
  );
});

test("loader público abre V2 pelo RPC sem sessão de autenticação", async () => {
  const payload = createV2Payload();
  const token = "a".repeat(43);
  let requestedToken: string | null = null;

  const result = await loadPublicConsolidatedPublishedPayload(
    token,
    async (publicToken) => {
      requestedToken = publicToken;
      return { data: payload, error: null };
    },
  );

  assert.deepEqual(result, payload);
  assert.equal(requestedToken, token);

  let invalidTokenRequested = false;
  const invalidTokenResult = await loadPublicConsolidatedPublishedPayload(
    "invalid",
    async () => {
      invalidTokenRequested = true;
      return { data: payload, error: null };
    },
  );
  assert.equal(invalidTokenResult, null);
  assert.equal(invalidTokenRequested, false);
});

test("layout mensal de PDF renderiza V2 com grupos e comparativos históricos", () => {
  const data = buildConsolidatedPublishedDashboardData(
    groupedReport,
    "https://storage.example.com/logo.png",
  );
  const markup = renderToStaticMarkup(
    createElement(ReportPrintLayout, {
      data,
      showCover: false,
      periodHeading: "Junho 2026",
    }),
  );

  assert.match(markup, /consolidated-print-period-heading/);
  assert.match(markup, /E-mail/);
  assert.match(markup, /Newsletter/);
  assert.match(markup, />32</);
  assert.match(markup, />29</);
  assert.match(markup, /CRM/);
});
