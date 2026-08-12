import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  consolidatedReportStatusSchema,
  consolidatedReportTitleSchema,
  createConsolidatedReportSchema,
} from "@/lib/validations/consolidated-report";

const clientId = "00000000-0000-4000-8000-000000000001";
const reportIdA = "00000000-0000-4000-8000-000000000002";
const reportIdB = "00000000-0000-4000-8000-000000000003";
const foundationMigration = readFileSync(
  new URL(
    "../../../supabase/migrations/20260811233442_consolidated_reports_foundation.sql",
    import.meta.url,
  ),
  "utf8",
);

const validInput = {
  clientId,
  title: "Relatório consolidado de marketing",
  reportIds: [reportIdA, reportIdB],
};

test("createConsolidatedReportSchema aceita dois relatórios mensais distintos", () => {
  assert.deepEqual(createConsolidatedReportSchema.parse(validInput), validInput);
});

test("createConsolidatedReportSchema rejeita nenhuma seleção ou apenas um relatório", () => {
  assert.equal(
    createConsolidatedReportSchema.safeParse({ ...validInput, reportIds: [] }).success,
    false,
  );
  assert.equal(
    createConsolidatedReportSchema.safeParse({
      ...validInput,
      reportIds: [reportIdA],
    }).success,
    false,
  );
});

test("createConsolidatedReportSchema rejeita UUID inválido e IDs duplicados", () => {
  assert.equal(
    createConsolidatedReportSchema.safeParse({
      ...validInput,
      reportIds: ["not-a-uuid", reportIdB],
    }).success,
    false,
  );
  assert.equal(
    createConsolidatedReportSchema.safeParse({
      ...validInput,
      reportIds: [reportIdA, reportIdA],
    }).success,
    false,
  );
});

test("schemas de título e status aceitam somente o contrato do consolidado", () => {
  assert.equal(consolidatedReportTitleSchema.parse("  Consolidado Q2  "), "Consolidado Q2");
  assert.equal(consolidatedReportTitleSchema.safeParse(" ").success, false);
  assert.equal(consolidatedReportStatusSchema.parse("draft"), "draft");
  assert.equal(consolidatedReportStatusSchema.parse("published"), "published");
  assert.equal(consolidatedReportStatusSchema.safeParse("complete").success, false);
});

test("migration preserva integridade, RLS, grants mínimos e RPC pública isolada", () => {
  assert.match(
    foundationMigration,
    /add constraint reports_id_client_unique unique \(id, client_id\);/,
  );
  assert.match(
    foundationMigration,
    /foreign key \(consolidated_report_id, client_id\)\s+references public\.consolidated_reports\(id, client_id\)\s+on delete cascade,/,
  );
  assert.match(
    foundationMigration,
    /foreign key \(report_id, client_id\)\s+references public\.reports\(id, client_id\)\s+on delete restrict/,
  );
  assert.match(
    foundationMigration,
    /alter table public\.consolidated_reports enable row level security;/,
  );
  assert.match(
    foundationMigration,
    /create policy "Active app users can manage consolidated reports"\s+on public\.consolidated_reports for all to authenticated\s+using \(\(select private\.is_active_app_user\(\)\)\)\s+with check \(\(select private\.is_active_app_user\(\)\)\);/,
  );
  assert.match(
    foundationMigration,
    /revoke all privileges on table public\.consolidated_report_public_links\s+from authenticated, anon, public;/,
  );
  assert.match(
    foundationMigration,
    /grant select, insert, update\s+on table public\.consolidated_report_public_links\s+to authenticated;/,
  );
  assert.match(
    foundationMigration,
    /grant select, insert, delete\s+on table public\.consolidated_report_items\s+to authenticated;/,
  );
  assert.match(
    foundationMigration,
    /create or replace function public\.get_public_consolidated_report_payload\(p_token text\)\s+returns jsonb\s+language plpgsql\s+stable\s+security definer\s+set search_path = ''/,
  );
  assert.match(
    foundationMigration,
    /and public_links\.is_active = true\s+and public_links\.revoked_at is null\s+and \(public_links\.expires_at is null or public_links\.expires_at > now\(\)\)\s+and consolidated_reports\.status = 'published'\s+and consolidated_reports\.published_payload is not null;/,
  );
  assert.match(
    foundationMigration,
    /revoke all on function public\.get_public_consolidated_report_payload\(text\)\s+from public, authenticated;\s+grant execute on function public\.get_public_consolidated_report_payload\(text\)\s+to anon;/,
  );
  assert.doesNotMatch(foundationMigration, /grant all/i);
});
