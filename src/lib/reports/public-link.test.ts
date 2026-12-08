import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

import { parsePublicReportPayload } from "../validations/public-report";
import {
  getPublicConsolidatedReportPath,
  getPublicReportPath,
  isPublicReportAvailable,
} from "./public-link";

const token = "A".repeat(43);
const publicPayloadMigration = readFileSync(
  new URL(
    "../../../supabase/migrations/20260811222810_allow_unpublished_previous_comparison.sql",
    import.meta.url,
  ),
  "utf8",
);

function payloadWithoutPublicPreviousReport() {
  return {
    report: {
      status: "published",
      periodStart: "2026-08-01",
      previousPeriodStart: "2026-07-01",
      previousReportExists: false,
    },
    client: {
      name: "Cliente",
      logoPath: null,
      primaryColor: null,
      website: null,
    },
    platforms: [
      {
        key: "instagram",
        name: "Instagram",
        slug: "instagram",
        category: "social",
        sortOrder: 10,
        metrics: [
          {
            key: "visualizacoes",
            name: "Visualizações",
            slug: "visualizacoes",
            valueType: "integer",
            performanceDirection: "higher_is_better",
            comparisonMode: "percentage",
            decimalPlaces: 0,
            sortOrder: 10,
            currentValue: 130,
            previousValue: null as number | null,
          },
        ],
      },
    ],
    leadSources: [
      {
        key: "whatsapp",
        name: "WhatsApp",
        slug: "whatsapp",
        sortOrder: 10,
        currentValue: 12,
        previousValue: null,
      },
    ],
  };
}

describe("getPublicReportPath", () => {
  it("formata somente tokens públicos válidos", () => {
    assert.equal(getPublicReportPath(token), `/r/${token}`);
    assert.throws(() => getPublicReportPath("report-id"));
  });
});

describe("getPublicConsolidatedReportPath", () => {
  it("formata somente tokens públicos válidos para a rota consolidada", () => {
    assert.equal(getPublicConsolidatedReportPath(token), `/c/${token}`);
    assert.throws(() => getPublicConsolidatedReportPath("consolidated-id"));
  });
});

describe("isPublicReportAvailable", () => {
  const now = new Date("2026-08-08T12:00:00Z");

  it("aceita relatório publicado com link ativo e não expirado", () => {
    assert.equal(
      isPublicReportAvailable(
        { status: "published", isActive: true, expiresAt: null },
        now,
      ),
      true,
    );
  });

  it("rejeita relatório concluído, link inativo e link expirado", () => {
    assert.equal(
      isPublicReportAvailable(
        { status: "complete", isActive: true, expiresAt: null },
        now,
      ),
      false,
    );
    assert.equal(
      isPublicReportAvailable(
        { status: "published", isActive: false, expiresAt: null },
        now,
      ),
      false,
    );
    assert.equal(
      isPublicReportAvailable(
        {
          status: "published",
          isActive: true,
          expiresAt: "2026-08-08T11:59:59Z",
        },
        now,
      ),
      false,
    );
  });

  it("rejeita estado ativo com marca de revogação", () => {
    assert.equal(isPublicReportAvailable({
      status: "published",
      isActive: true,
      expiresAt: null,
      revokedAt: now.toISOString(),
    }, now), false);
  });
});

describe("parsePublicReportPayload", () => {
  it("transforma o payload reduzido sem depender de IDs administrativos", () => {
    const parsed = parsePublicReportPayload({
      report: {
        status: "published",
        periodStart: "2026-08-01",
        previousPeriodStart: "2026-07-01",
        previousReportExists: true,
      },
      client: {
        name: "Cliente Histórico",
        logoPath: "cliente/logo-antiga.png",
        primaryColor: "#0043A6",
        website: null,
      },
      platforms: [
        {
          key: "instagram",
          name: "Instagram",
          slug: "instagram",
          category: "social",
          sortOrder: 10,
          metrics: [
            {
              key: "visualizacoes",
              name: "Visualizações",
              slug: "visualizacoes",
              valueType: "integer",
              performanceDirection: "higher_is_better",
              comparisonMode: "percentage",
              decimalPlaces: 0,
              sortOrder: 10,
              currentValue: 130,
              previousValue: 100,
            },
          ],
        },
      ],
      leadSources: [],
    });

    assert.ok(parsed);
    assert.equal(parsed.client.name, "Cliente Histórico");
    assert.equal(parsed.platforms[0].metrics[0].previousValue, 100);
    assert.equal("id" in parsed.report, false);
  });

  it("rejeita relatório que não esteja publicado", () => {
    assert.equal(
      parsePublicReportPayload({
        report: {
          status: "complete",
          periodStart: "2026-08-01",
          previousPeriodStart: "2026-07-01",
          previousReportExists: true,
        },
        client: {
          name: "Cliente",
          logoPath: null,
          primaryColor: null,
          website: null,
        },
        platforms: [],
        leadSources: [],
      }),
      null,
    );
  });

  it("aceita ausência de comparação quando o período anterior não é permitido", () => {
    for (const scenario of ["complete", "draft", "ausente"]) {
      const parsed = parsePublicReportPayload(payloadWithoutPublicPreviousReport());
      assert.ok(parsed, `payload sem anterior permitido deve ser válido (${scenario})`);
      assert.equal(parsed.report.previousReportExists, false);
      assert.equal(parsed.platforms[0].metrics[0].previousValue, null);
      assert.equal(parsed.leadSources[0].previousValue, null);
    }
  });

  it("rejeita valores anteriores quando a RPC informa ausência de relatório anterior permitido", () => {
    const payload = payloadWithoutPublicPreviousReport();
    payload.platforms[0].metrics[0].previousValue = 100;
    assert.equal(parsePublicReportPayload(payload), null);
  });
});

describe("migration de comparação pública", () => {
  it("rejeita link revogado mesmo quando o link ainda está marcado como ativo", () => {
    assert.match(
      publicPayloadMigration,
      /where public_links\.token = p_token\s+and public_links\.is_active = true\s+and public_links\.revoked_at is null\s+and \(public_links\.expires_at is null or public_links\.expires_at > now\(\)\)\s+and reports\.status = 'published';/,
    );
  });

  it("mantém a regra publicada por padrão e permite apenas complete quando configurado", () => {
    assert.match(
      publicPayloadMigration,
      /add column allow_unpublished_previous_comparison boolean not null default false;/,
    );
    assert.match(
      publicPayloadMigration,
      /where reports\.client_id = current_report\.client_id\s+and reports\.period_start = previous_period_start\s+and \(\s+reports\.status = 'published'\s+or \(\s+current_report\.allow_unpublished_previous_comparison\s+and reports\.status = 'complete'\s+\)\s+\);/,
    );
    assert.doesNotMatch(publicPayloadMigration, /reports\.status = 'draft'/);
  });
});
