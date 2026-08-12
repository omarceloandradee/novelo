import assert from "node:assert/strict";
import test from "node:test";

import {
  consolidatedPublishedPayloadV1Schema,
  parseConsolidatedPublishedPayload,
} from "@/lib/validations/consolidated-published-payload";
import { getPreviousReportPeriod } from "@/lib/reports/format";
import type { ConsolidatedPublishedPayloadV1 } from "@/types/consolidated-report";

const mayPeriod = "2026-05-01";
const junePeriod = "2026-06-01";

function createValidPayload(): ConsolidatedPublishedPayloadV1 {
  return {
    version: 1 as const,
    title: "RelatÃ³rio consolidado de marketing",
    client: {
      name: "IAG",
      logoPath: "clients/iag/logo.png",
      primaryColor: "#6D28D9",
      website: "https://iag.example.com",
    },
    periodRange: {
      start: mayPeriod,
      end: junePeriod,
    },
    includedPeriods: [mayPeriod, junePeriod],
    reports: [
      {
        periodStart: mayPeriod,
        previousPeriodStart: "2026-04-01",
        previousReportExists: true,
        client: {
          name: "IAG",
          logoPath: "clients/iag/logo.png",
          primaryColor: "#6D28D9",
          website: "https://iag.example.com",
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
                currentValue: 4.5,
                previousValue: 4.1,
              },
            ],
          },
        ],
        leadSources: [
          {
            key: "organic",
            name: "OrgÃ¢nico",
            slug: "organic",
            sortOrder: 1,
            currentValue: 32,
            previousValue: 29,
          },
        ],
      },
      {
        periodStart: junePeriod,
        previousPeriodStart: mayPeriod,
        previousReportExists: true,
        client: {
          name: "IAG",
          logoPath: "clients/iag/logo.png",
          primaryColor: "#6D28D9",
          website: "https://iag.example.com",
        },
        platforms: [],
        leadSources: [],
      },
    ],
  };
}

function clonePayload() {
  return structuredClone(createValidPayload());
}

test("aceita o contrato pÃºblico V1 mÃ­nimo com dois meses", () => {
  const payload = clonePayload();
  const parsed = parseConsolidatedPublishedPayload(payload);

  assert.deepEqual(parsed, payload);
});

test("normaliza o tÃ­tulo e rejeita versÃ£o desconhecida ou campos extras", () => {
  const payload = clonePayload();
  payload.title = "  Consolidado Q2  ";
  assert.equal(parseConsolidatedPublishedPayload(payload)?.title, "Consolidado Q2");

  const unsupportedVersion = clonePayload();
  // @ts-expect-error Exercita a validaÃ§Ã£o de entrada desconhecida.
  unsupportedVersion.version = 2;
  assert.equal(parseConsolidatedPublishedPayload(unsupportedVersion), null);

  const stringVersion = { ...clonePayload(), version: "1" };
  assert.equal(parseConsolidatedPublishedPayload(stringVersion), null);
  assert.equal(parseConsolidatedPublishedPayload({ ...clonePayload(), token: "secret" }), null);
});

test("rejeita tÃ­tulo vazio ou maior que 160 caracteres", () => {
  assert.equal(
    parseConsolidatedPublishedPayload({ ...clonePayload(), title: "   " }),
    null,
  );
  assert.equal(
    parseConsolidatedPublishedPayload({
      ...clonePayload(),
      title: "a".repeat(161),
    }),
    null,
  );
});

test("valida datas mensais, intervalo e perÃ­odos incluÃ­dos", () => {
  const invalidDate = clonePayload();
  invalidDate.periodRange.start = "2026-02-30";
  assert.equal(parseConsolidatedPublishedPayload(invalidDate), null);

  const reversedRange = clonePayload();
  reversedRange.periodRange = { start: junePeriod, end: mayPeriod };
  assert.equal(parseConsolidatedPublishedPayload(reversedRange), null);

  const onePeriod = clonePayload();
  onePeriod.includedPeriods = [mayPeriod];
  assert.equal(parseConsolidatedPublishedPayload(onePeriod), null);

  const duplicatePeriod = clonePayload();
  duplicatePeriod.includedPeriods = [mayPeriod, mayPeriod];
  assert.equal(parseConsolidatedPublishedPayload(duplicatePeriod), null);

  const unorderedPeriods = clonePayload();
  unorderedPeriods.includedPeriods = [junePeriod, mayPeriod];
  assert.equal(parseConsolidatedPublishedPayload(unorderedPeriods), null);
});

test("exige que reports e includedPeriods tenham a mesma quantidade, conjunto e ordem", () => {
  const missingReport = clonePayload();
  missingReport.reports.pop();
  assert.equal(parseConsolidatedPublishedPayload(missingReport), null);

  const mismatchedReport = clonePayload();
  mismatchedReport.reports[1].periodStart = "2026-07-01";
  mismatchedReport.reports[1].previousPeriodStart = junePeriod;
  assert.equal(parseConsolidatedPublishedPayload(mismatchedReport), null);

  const unorderedReports = clonePayload();
  unorderedReports.reports.reverse();
  assert.equal(parseConsolidatedPublishedPayload(unorderedReports), null);
});

test("exige o mÃªs-calendÃ¡rio anterior, inclusive na transiÃ§Ã£o de ano", () => {
  assert.equal(getPreviousReportPeriod("2026-01-01"), "2025-12-01");

  const payload = clonePayload();
  payload.reports[0].previousPeriodStart = "2026-03-01";
  assert.equal(parseConsolidatedPublishedPayload(payload), null);
});

test("aceita logoPath de Storage ou null, sem URL resolvida obrigatÃ³ria", () => {
  const withoutLogo = clonePayload();
  withoutLogo.client.logoPath = null;
  withoutLogo.reports.forEach((report) => {
    report.client.logoPath = null;
  });
  assert.notEqual(parseConsolidatedPublishedPayload(withoutLogo), null);

  const storagePath = clonePayload();
  storagePath.client.logoPath = "client-id/logo.png";
  assert.equal(
    parseConsolidatedPublishedPayload(storagePath)?.client.logoPath,
    "client-id/logo.png",
  );

  const resolvedUrl = clonePayload();
  resolvedUrl.client.logoPath = "https://cdn.example.com/logo.png";
  assert.equal(parseConsolidatedPublishedPayload(resolvedUrl), null);
});

test("rejeita chaves duplicadas em plataformas, mÃ©tricas e fontes de lead", () => {
  const duplicatePlatform = clonePayload();
  duplicatePlatform.reports[0].platforms.push(
    structuredClone(duplicatePlatform.reports[0].platforms[0]),
  );
  assert.equal(parseConsolidatedPublishedPayload(duplicatePlatform), null);

  const duplicateMetric = clonePayload();
  duplicateMetric.reports[0].platforms[0].metrics.push(
    structuredClone(duplicateMetric.reports[0].platforms[0].metrics[0]),
  );
  assert.equal(parseConsolidatedPublishedPayload(duplicateMetric), null);

  const duplicateLeadSource = clonePayload();
  duplicateLeadSource.reports[0].leadSources.push(
    structuredClone(duplicateLeadSource.reports[0].leadSources[0]),
  );
  assert.equal(parseConsolidatedPublishedPayload(duplicateLeadSource), null);
});

test("mantÃ©m enums e valores numÃ©ricos do dashboard, sem campos administrativos", () => {
  const validValues = clonePayload();
  validValues.reports[0].platforms[0].metrics[0].currentValue = null;
  assert.notEqual(parseConsolidatedPublishedPayload(validValues), null);

  const invalidEnum = clonePayload();
  // @ts-expect-error Exercita a validaÃ§Ã£o de entrada desconhecida.
  invalidEnum.reports[0].platforms[0].metrics[0].valueType = "text";
  assert.equal(parseConsolidatedPublishedPayload(invalidEnum), null);

  const forbiddenFields = [
    "id",
    "reportId",
    "report_id",
    "clientId",
    "client_id",
    "platformId",
    "platform_id",
    "metricId",
    "metric_id",
    "token",
    "publicToken",
    "userId",
    "user_id",
    "allow_unpublished_previous_comparison",
  ];

  for (const key of forbiddenFields) {
    const payload = clonePayload() as Record<string, unknown>;
    payload[key] = "internal";
    assert.equal(
      consolidatedPublishedPayloadV1Schema.safeParse(payload).success,
      false,
      `campo administrativo ${key} deve ser rejeitado`,
    );
  }

  const nestedAdministrativeField = clonePayload();
  const metric = nestedAdministrativeField.reports[0].platforms[0]
    .metrics[0] as Record<string, unknown>;
  metric.metric_id = "internal";
  assert.equal(parseConsolidatedPublishedPayload(nestedAdministrativeField), null);

  const reportWithStatus = clonePayload();
  (reportWithStatus.reports[0] as Record<string, unknown>).status = "published";
  assert.equal(parseConsolidatedPublishedPayload(reportWithStatus), null);

  const clientWithId = clonePayload();
  (clientWithId.reports[0].client as Record<string, unknown>).client_id = "internal";
  assert.equal(parseConsolidatedPublishedPayload(clientWithId), null);
});

test("exige previousReportExists boolean", () => {
  const payload = clonePayload();
  // @ts-expect-error Exercita a validaÃ§Ã£o de entrada desconhecida.
  payload.reports[0].previousReportExists = "true";
  assert.equal(parseConsolidatedPublishedPayload(payload), null);
});

test("rejeita valores anteriores quando o comparativo congelado nÃ£o existe", () => {
  const payload = clonePayload();
  payload.reports[0].previousReportExists = false;
  assert.equal(parseConsolidatedPublishedPayload(payload), null);

  payload.reports[0].platforms[0].metrics.forEach((metric) => {
    metric.previousValue = null;
  });
  payload.reports[0].leadSources[0].previousValue = null;
  assert.notEqual(parseConsolidatedPublishedPayload(payload), null);
});
