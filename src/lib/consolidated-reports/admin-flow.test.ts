import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const actions = readFileSync(
  new URL(
    "../../app/(dashboard)/relatorios/consolidados/actions.ts",
    import.meta.url,
  ),
  "utf8",
);
const dataLayer = readFileSync(
  new URL("../data/consolidated-reports.ts", import.meta.url),
  "utf8",
);
const dashboard = readFileSync(
  new URL(
    "../../components/reports/dashboard/report-dashboard.tsx",
    import.meta.url,
  ),
  "utf8",
);

test("ações de draft delegam criação e edição às RPCs transacionais", () => {
  assert.match(actions, /rpc\(\s*"create_consolidated_report_draft"/);
  assert.match(actions, /rpc\(\s*"update_consolidated_report_draft"/);
  assert.doesNotMatch(actions, /from\("consolidated_report_items"\)/);
  assert.doesNotMatch(actions, /consolidated_report_public_links/);
  assert.doesNotMatch(actions, /published_payload/);
});

test("data layer carrega seleção publicada e preview em lote", () => {
  assert.match(dataLayer, /\.eq\("status", "published"\)/);
  assert.match(dataLayer, /\.in\("report_id", sourceReportIds\)/g);
  assert.match(dataLayer, /\.in\("period_start", previousPeriodStarts\)/);
  assert.doesNotMatch(dataLayer, /getReportDashboardData\(/);
  assert.doesNotMatch(dataLayer, /for \(const report of/);
});

test("preview respeita o toggle mensal e mantém âncoras isoladas", () => {
  assert.match(
    dataLayer,
    /previousCandidate\.status === "published" \|\|\s+period\.allowUnpublishedPreviousComparison/,
  );
  assert.match(dashboard, /embedded = false/);
  assert.match(dashboard, /idPrefix/);
  assert.match(dashboard, /!embedded \?/);
});
