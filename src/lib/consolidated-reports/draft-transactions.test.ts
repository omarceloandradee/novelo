import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(
  new URL(
    "../../../supabase/migrations/20260812000302_consolidated_report_draft_transactions.sql",
    import.meta.url,
  ),
  "utf8",
);

test("create_consolidated_report_draft valida autorizaÃ§Ã£o, cliente, tÃ­tulo e seleÃ§Ã£o", () => {
  assert.match(
    migration,
    /create or replace function public\.create_consolidated_report_draft\(\s+p_client_id uuid,\s+p_title text,\s+p_report_ids uuid\[\]\s+\)\s+returns uuid/,
  );
  assert.match(migration, /\(select auth\.uid\(\)\) is null\s+or not \(select private\.is_active_app_user\(\)\)/);
  assert.match(migration, /v_title := btrim\(p_title\);/);
  assert.match(migration, /char_length\(v_title\) > 160/);
  assert.match(migration, /p_report_ids is null or cardinality\(p_report_ids\) < 2/);
  assert.match(migration, /array_position\(p_report_ids, null\) is not null/);
  assert.match(migration, /select distinct selected_report_ids\.report_id/);
  assert.match(migration, /clients\.id = p_client_id\s+and clients\.is_active = true\s+for update/);
});

test("create_consolidated_report_draft revalida mensais published e insere cabeÃ§alho e itens atomicamente", () => {
  assert.match(migration, /from public\.reports as reports[\s\S]*?for update of reports/);
  assert.match(
    migration,
    /locked_reports\.client_id = p_client_id\s+and locked_reports\.status = 'published'/,
  );
  assert.match(migration, /insert into public\.consolidated_reports \([\s\S]*?client_name_snapshot,[\s\S]*?client_website_snapshot/);
  assert.match(migration, /v_client\.name,[\s\S]*?v_client\.website/);
  assert.match(migration, /insert into public\.consolidated_report_items \([\s\S]*?consolidated_report_id,[\s\S]*?report_id,[\s\S]*?client_id/);
  assert.match(migration, /return v_consolidated_report_id;/);
  assert.doesNotMatch(migration, /insert into public\.consolidated_report_public_links/);
});

test("update_consolidated_report_draft trava o draft, preserva o cliente e substitui itens na mesma transaÃ§Ã£o", () => {
  assert.match(
    migration,
    /create or replace function public\.update_consolidated_report_draft\(\s+p_consolidated_report_id uuid,\s+p_title text,\s+p_report_ids uuid\[\]\s+\)\s+returns uuid/,
  );
  const updateFunction = migration.slice(
    migration.indexOf("create or replace function public.update_consolidated_report_draft"),
  );
  assert.doesNotMatch(updateFunction, /p_client_id uuid/);
  assert.match(updateFunction, /from public\.consolidated_reports as consolidated_reports[\s\S]*?for update;/);
  assert.match(updateFunction, /v_consolidated_report\.status <> 'draft'/);
  assert.match(
    updateFunction,
    /locked_reports\.client_id = v_consolidated_report\.client_id\s+and locked_reports\.status = 'published'/,
  );
  assert.match(updateFunction, /update public\.consolidated_reports\s+set title = v_title/);
  assert.match(updateFunction, /delete from public\.consolidated_report_items[\s\S]*?insert into public\.consolidated_report_items/);
  assert.match(updateFunction, /return v_consolidated_report\.id;/);
});

test("RPCs administrativas mantÃªm RLS, search_path seguro e grants somente para authenticated", () => {
  assert.match(migration, /security invoker\s+set search_path = ''/g);
  assert.doesNotMatch(migration, /security definer/);
  assert.match(
    migration,
    /revoke all on function public\.create_consolidated_report_draft\(uuid, text, uuid\[\]\)\s+from public, anon;\s+grant execute on function public\.create_consolidated_report_draft\(uuid, text, uuid\[\]\)\s+to authenticated;/,
  );
  assert.match(
    migration,
    /revoke all on function public\.update_consolidated_report_draft\(uuid, text, uuid\[\]\)\s+from public, anon;\s+grant execute on function public\.update_consolidated_report_draft\(uuid, text, uuid\[\]\)\s+to authenticated;/,
  );
  assert.doesNotMatch(migration, /get_public_consolidated_report_payload/);
});
