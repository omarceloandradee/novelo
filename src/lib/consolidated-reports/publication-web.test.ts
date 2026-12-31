import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { publicLinkResultSchema } from "@/lib/validations/report";

const actions = readFileSync(
  new URL(
    "../../app/(dashboard)/relatorios/consolidados/actions.ts",
    import.meta.url,
  ),
  "utf8",
);
const preview = readFileSync(
  new URL(
    "../../app/(dashboard)/relatorios/consolidados/[id]/visualizar/page.tsx",
    import.meta.url,
  ),
  "utf8",
);
const publicRoute = readFileSync(
  new URL("../../app/c/[token]/page.tsx", import.meta.url),
  "utf8",
);
const printRoute = readFileSync(
  new URL("../../app/c/[token]/imprimir/page.tsx", import.meta.url),
  "utf8",
);
const printLayout = readFileSync(
  new URL(
    "../../components/reports/print/consolidated-report-print-layout.tsx",
    import.meta.url,
  ),
  "utf8",
);
const reportPrintLayout = readFileSync(
  new URL("../../components/reports/print/report-print-layout.tsx", import.meta.url),
  "utf8",
);
const globalStyles = readFileSync(
  new URL("../../app/globals.css", import.meta.url),
  "utf8",
);
const publicData = readFileSync(
  new URL("../data/public-consolidated-reports.ts", import.meta.url),
  "utf8",
);
const publicPayloadResolver = readFileSync(
  new URL("./public-payload.ts", import.meta.url),
  "utf8",
);
const publicClient = readFileSync(
  new URL("../supabase/public.ts", import.meta.url),
  "utf8",
);
const controls = readFileSync(
  new URL("../../components/reports/consolidated-publication-controls.tsx", import.meta.url),
  "utf8",
);
const publishedView = readFileSync(
  new URL("../../components/reports/consolidated-published-report-view.tsx", import.meta.url),
  "utf8",
);
const tokenGenerator = readFileSync(
  new URL("../reports/public-token.server.ts", import.meta.url),
  "utf8",
);

test("ações administrativas geram token criptográfico no servidor e repetem somente colisões", () => {
  assert.match(actions, /import \{ generateSecurePublicReportToken \}/);
  assert.match(actions, /publishConsolidatedReportAction/);
  assert.match(actions, /regenerateConsolidatedPublicLinkAction/);
  assert.match(actions, /for \(let attempt = 0; attempt < 3; attempt \+= 1\)/);
  assert.match(actions, /error\?\.code === "23505"/);
  assert.match(actions, /publish_consolidated_report/);
  assert.match(actions, /regenerate_consolidated_report_public_link/);
  assert.match(actions, /unpublish_consolidated_report/);
  assert.match(
    actions,
    /publicLinkResultSchema\.pick\(\{ token: true \}\)\.safeParse\(data\)/,
  );
  assert.match(actions, /revalidateConsolidatedReport/);
  assert.match(tokenGenerator, /randomBytes\(32\)\.toString\("base64url"\)/);
  assert.doesNotMatch(actions, /Math\.random/);
});

test("publish consolidado aceita o shape real da RPC sem isActive", () => {
  const result = publicLinkResultSchema.pick({ token: true }).safeParse({
    token: "A".repeat(43),
    publishedAt: "2026-08-12T12:00:00.000Z",
  });

  assert.equal(result.success, true);
});

test("controles confirmam publication, regeneração e despublicação sem gerar token no browser", () => {
  assert.match(controls, /Publicar relatório consolidado\?/);
  assert.match(controls, /Gerar um novo link\?/);
  assert.match(controls, /Despublicar relatório consolidado\?/);
  assert.match(controls, /navigator\.clipboard/);
  assert.match(controls, /getPublicConsolidatedReportPath/);
  assert.match(controls, /Publicação e exportação/);
  assert.match(controls, /PrintReportButton printPath=\{`\/c\/\$\{token\}\/imprimir`\}/);
  assert.doesNotMatch(controls, /randomBytes|Math\.random/);
});

test("prévia e publicação usam a mesma visualização consolidada", () => {
  assert.match(publishedView, /<ConsolidatedReportView/);
  assert.match(publishedView, /clientName=\{payload\.client\.name\}/);
  assert.match(publishedView, /buildConsolidatedPublishedDashboardData/);
  assert.match(preview, /<ConsolidatedReportView/);
});

test("preview administrativo usa dados dinâmicos apenas para draft e snapshot para publicado", () => {
  assert.match(preview, /consolidated\.status === "published"/);
  assert.match(preview, /parseConsolidatedPublishedPayload\(/);
  assert.match(preview, /ConsolidatedPublishedReportView payload=\{payload\}/);
  assert.match(preview, /const preview = await getConsolidatedPreviewData\(id\)/);
  assert.match(preview, /Não foi possível carregar o snapshot publicado\./);
});

test("rota pública usa somente a RPC pública, parser e proteção contra cache/indexação", () => {
  assert.match(publicRoute, /getPublicConsolidatedPublishedPayload/);
  assert.match(publicRoute, /dynamic = "force-dynamic"/);
  assert.match(publicRoute, /index: false/);
  assert.match(publicRoute, /follow: false/);
  assert.match(publicRoute, /nocache: true/);
  assert.match(publicRoute, /Relatório indisponível/);
  assert.match(publicRoute, /Relatório consolidado/);
  assert.match(publicRoute, /Na janela de impressão, escolha “Salvar como PDF”\./);
  assert.doesNotMatch(publicRoute, /<Brand compact \/>/);
  assert.match(publicRoute, /<PrintReportButton printPath=\{`\/c\/\$\{token\}\/imprimir`\} \/>/);
  assert.doesNotMatch(publicRoute, /report_public_links|consolidated_reports|report_platforms/);

  assert.match(publicData, /get_public_consolidated_report_payload/);
  assert.match(publicData, /loadPublicConsolidatedPublishedPayload/);
  assert.doesNotMatch(publicData, /\.from\(/);
  assert.doesNotMatch(publicData, /auth\.getUser|auth\.getSession/);
  assert.match(publicPayloadResolver, /parseConsolidatedPublishedPayload/);
  assert.match(publicPayloadResolver, /PUBLIC_REPORT_TOKEN_PATTERN/);
  assert.match(publicClient, /supabasePublishableKey/);
  assert.match(publicClient, /persistSession: false/);
});

test("impressão consolidada usa o snapshot público e pagina tendências e períodos com rodapé sequencial", () => {
  assert.match(printRoute, /getPublicConsolidatedPublishedPayload/);
  assert.match(printRoute, /ConsolidatedReportPrintLayout/);
  assert.match(printRoute, /dynamic = "force-dynamic"/);
  assert.match(printRoute, /index: false/);
  assert.match(printRoute, /follow: false/);
  assert.match(printRoute, /nocache: true/);
  assert.doesNotMatch(printRoute, /\.from\(|consolidated_reports|report_platforms/);
  assert.match(printLayout, /<Brand className="print-brand" \/>/);
  assert.match(printLayout, /getConsolidatedTrendPrintPageCount/);
  assert.match(printLayout, /<ConsolidatedTrends[\s\S]*pageStart=\{2\}/);
  assert.match(printLayout, /ConsolidatedPeriodPrintPage/);
  assert.match(printLayout, /ConsolidatedPeriodLeadsPrintPage/);
  assert.match(printLayout, /leadMetricCount <= 6/);
  assert.match(printLayout, /platformPages\.length <= 1/);
  assert.match(printLayout, /kind: "leads", period/);
  assert.match(printLayout, /splitPlatforms/);
  assert.match(printLayout, /Página 1 de \{totalPages\}/);
  assert.doesNotMatch(printLayout, /<ReportPrintLayout/);
  assert.match(reportPrintLayout, /showCover = true/);
  assert.match(reportPrintLayout, /showCover \? <PrintCover data=\{data\} totalPages=\{totalPages\} \/> : null/);
  assert.match(reportPrintLayout, /consolidated-print-period-heading/);
  assert.match(reportPrintLayout, /consolidated-print-period-rule/);
  assert.match(reportPrintLayout, /function ConsolidatedPeriodLeadSummary/);
  assert.match(reportPrintLayout, /print-period-leads-page/);
  assert.match(globalStyles, /size: A4 landscape/);
  assert.match(globalStyles, /\.print-period-details-heading/);
  assert.match(publicRoute, /printPath=\{`\/c\/\$\{token\}\/imprimir`\}/);
});
