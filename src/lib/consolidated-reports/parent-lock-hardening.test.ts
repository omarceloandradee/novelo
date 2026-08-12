import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(
  new URL(
    "../../../supabase/migrations/20260812013000_consolidated_parent_lock_hardening.sql",
    import.meta.url,
  ),
  "utf8",
);

const publicationMigration = readFileSync(
  new URL(
    "../../../supabase/migrations/20260812014936_consolidated_report_publication.sql",
    import.meta.url,
  ),
  "utf8",
);

function getFunction(name: string, nextName: string) {
  const start = migration.indexOf(`create function private.${name}`);
  const end = migration.indexOf(`create function private.${nextName}`, start);

  return migration.slice(start, end === -1 ? migration.length : end);
}

test("hardening cria quatro triggers BEFORE por linha para todas as mutaÃ§Ãµes filhas", () => {
  for (const [table, fn] of [
    ["consolidated_report_items", "enforce_consolidated_item_parent_lock"],
    ["report_platforms", "enforce_report_platform_parent_lock"],
    ["report_metrics", "enforce_report_metric_parent_lock"],
    ["report_lead_sources", "enforce_report_lead_source_parent_lock"],
  ]) {
    assert.match(
      migration,
      new RegExp(
        `create trigger ${table}_enforce_parent_lock\\s+before insert or update or delete on public\\.${table}\\s+for each row\\s+execute function private\\.${fn}\\(\\);`,
      ),
    );
  }
});

test("triggers usam SECURITY INVOKER, search_path seguro e nÃ£o expÃµem helpers", () => {
  assert.match(migration, /security invoker\s+set search_path = ''/g);
  assert.doesNotMatch(migration, /security definer/i);
  assert.doesNotMatch(migration, /grant\s+(select|insert|update|delete|all)\s+on table/i);
  assert.doesNotMatch(migration, /alter table|create policy|create or replace function public\./i);

  for (const fn of [
    "enforce_consolidated_item_parent_lock",
    "enforce_report_platform_parent_lock",
    "enforce_report_metric_parent_lock",
    "enforce_report_lead_source_parent_lock",
  ]) {
    assert.match(
      migration,
      new RegExp(
        `revoke all on function private\\.${fn}\\(\\)\\s+from public, anon, authenticated;`,
      ),
    );
  }
});

test("item e plataformas bloqueiam os pais diretos em UUID asc e preservam cascade de DELETE", () => {
  const item = getFunction(
    "enforce_consolidated_item_parent_lock",
    "enforce_report_platform_parent_lock",
  );
  const platform = getFunction(
    "enforce_report_platform_parent_lock",
    "enforce_report_metric_parent_lock",
  );

  assert.match(
    item,
    /array\[\s+old\.consolidated_report_id,\s+new\.consolidated_report_id\s+\]/,
  );
  assert.match(item, /from public\.consolidated_reports[\s\S]*?for update;/);
  assert.match(item, /select distinct parent_ids\.id[\s\S]*?order by parent_ids\.id asc/);
  assert.match(item, /if not found and tg_op <> 'DELETE'/);
  assert.match(item, /ON DELETE CASCADE/);

  assert.match(platform, /array\[old\.report_id, new\.report_id\]/);
  assert.match(platform, /from public\.reports[\s\S]*?for update;/);
  assert.match(platform, /select distinct parent_ids\.id[\s\S]*?order by parent_ids\.id asc/);
  assert.match(platform, /if not found and tg_op <> 'DELETE'/);
  assert.match(platform, /missing report is allowed only for the immediate FK cascade/);
});

test("mÃ©tricas resolvem report por plataforma, revalidam o mapeamento e tratam cascade apenas no DELETE", () => {
  const metric = getFunction(
    "enforce_report_metric_parent_lock",
    "enforce_report_lead_source_parent_lock",
  );

  assert.match(metric, /from public\.report_platforms as report_platforms/);
  assert.match(metric, /report_platforms\.report_id/);
  assert.match(metric, /array\[old\.report_platform_id, new\.report_platform_id\]/);
  assert.match(metric, /select distinct report_ids\.id[\s\S]*?order by report_ids\.id asc/);
  assert.match(metric, /from public\.reports as reports[\s\S]*?for update;/);
  assert.match(metric, /elsif tg_op = 'DELETE' then[\s\S]*?array\[old\.report_platform_id\]/);
  assert.match(metric, /if not found then\s+if tg_op = 'DELETE' then\s+continue;/);
  assert.match(metric, /if not found and tg_op <> 'DELETE'/);
  assert.match(metric, /Re-resolve after the parent locks/);
  assert.match(metric, /from unnest\(v_platform_ids\) as platform_ids/);
  assert.match(metric, /report platform parent changed concurrently; retry/);
});

test("leads bloqueiam reports diretos, inclusive quando o pai mudaria", () => {
  const lead = getFunction("enforce_report_lead_source_parent_lock", "missing");

  assert.match(lead, /array\[old\.report_id, new\.report_id\]/);
  assert.match(lead, /from public\.reports as reports[\s\S]*?for update;/);
  assert.match(lead, /select distinct parent_ids\.id[\s\S]*?order by parent_ids\.id asc/);
  assert.match(lead, /if not found and tg_op <> 'DELETE'/);
});

test("hardening documenta o mutex de pai e a publication pendente não trava filhos", () => {
  assert.match(
    migration,
    /Parent rows are the mandatory serialization boundary for child report data\./,
  );
  assert.match(
    publicationMigration,
    /20260812013000_consolidated_parent_lock_hardening[\s\S]*?for update of reports;/,
  );
  assert.doesNotMatch(publicationMigration, /for share;/);
  for (const table of [
    "consolidated_report_items",
    "report_platforms",
    "report_metrics",
    "report_lead_sources",
  ]) {
    assert.doesNotMatch(
      publicationMigration,
      new RegExp(
        `(?:from|join) public\\.${table}[^;]*\\bfor (?:share|update)\\b`,
        "i",
      ),
    );
  }
  assert.doesNotMatch(migration, /create or replace function public\.(create|update|publish|unpublish|regenerate)_/);
});
