import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const migration = readFileSync(
  new URL(
    "../../../supabase/migrations/20260812014936_consolidated_report_publication.sql",
    import.meta.url,
  ),
  "utf8",
);

const helperStart = migration.indexOf(
  "create or replace function private.build_consolidated_published_payload",
);
const publishStart = migration.indexOf(
  "create or replace function public.publish_consolidated_report",
);
const unpublishStart = migration.indexOf(
  "create or replace function public.unpublish_consolidated_report",
);
const regenerateStart = migration.indexOf(
  "create or replace function public.regenerate_consolidated_report_public_link",
);
const helper = migration.slice(helperStart, publishStart);
const publish = migration.slice(publishStart, unpublishStart);
const unpublish = migration.slice(unpublishStart, regenerateStart);
const regenerate = migration.slice(regenerateStart);

test("builder privado monta exclusivamente o contrato V1 ordenado e sem dados administrativos", () => {
  assert.match(
    helper,
    /private\.build_consolidated_published_payload\(\s+p_consolidated_report_id uuid\s+\)\s+returns jsonb\s+language plpgsql\s+security invoker\s+set search_path = ''/,
  );
  assert.match(helper, /'version', 1/);
  assert.match(helper, /'title', consolidated_reports\.title/);
  assert.match(helper, /'logoPath', consolidated_reports\.client_logo_url_snapshot/);
  assert.match(helper, /'periodRange', jsonb_build_object\(\s+'start', period_summary\.start_period,\s+'end', period_summary\.end_period/);
  assert.match(helper, /'includedPeriods', period_summary\.included_periods/);
  assert.match(helper, /jsonb_agg\(current_reports\.period_start order by current_reports\.period_start\)/);
  assert.match(helper, /order by current_reports\.period_start, current_reports\.id/);
  assert.match(helper, /order by\s+report_platforms\.sort_order,[\s\S]*report_platforms\.id/);
  assert.match(helper, /order by report_metrics\.sort_order,[\s\S]*report_metrics\.id/);
  assert.match(helper, /order by\s+report_lead_sources\.sort_order,[\s\S]*report_lead_sources\.id/);
  assert.match(helper, /'previousPeriodStart',\s+\(current_reports\.period_start - interval '1 month'\)::date/);
  assert.match(helper, /'previousReportExists', previous_reports\.id is not null/);
  assert.match(helper, /current_reports\.allow_unpublished_previous_comparison[\s\S]*previous_reports\.status = 'complete'/);
  assert.match(helper, /previous_reports\.status = 'published'/);
  assert.doesNotMatch(helper, /'status'/);
  assert.doesNotMatch(helper, /'reportId'|'clientId'|'platformId'|'metricId'|'token'|'allow_unpublished_previous_comparison'/);
});

test("builder preserva plataformas, mÃ©tricas, leads e valores congelados com matching mensal", () => {
  assert.match(helper, /'platforms', coalesce/);
  assert.match(helper, /'metrics', coalesce/);
  assert.match(helper, /'leadSources', coalesce/);
  assert.match(helper, /'currentValue', report_metrics\.value/);
  assert.match(helper, /'previousValue', \(\s+select previous_metrics\.value/);
  assert.match(helper, /report_metrics\.client_metric_id is not null[\s\S]*previous_metrics\.client_metric_id = report_metrics\.client_metric_id/);
  assert.match(helper, /previous_platforms\.platform_slug = report_platforms\.platform_slug[\s\S]*previous_metrics\.slug = report_metrics\.slug/);
  assert.match(helper, /'currentValue', report_lead_sources\.value/);
  assert.match(helper, /'previousValue', \(\s+select previous_lead_sources\.value/);
  assert.match(helper, /report_lead_sources\.client_lead_source_id is not null[\s\S]*previous_lead_sources\.client_lead_source_id = report_lead_sources\.client_lead_source_id/);
  assert.match(helper, /or previous_lead_sources\.slug = report_lead_sources\.slug/);
  assert.doesNotMatch(helper, /get_public_report_payload|report_public_links/);
});

test("publish trava, revalida e persiste snapshot e link na mesma transaÃ§Ã£o", () => {
  assert.match(
    publish,
    /public\.publish_consolidated_report\(\s+p_consolidated_report_id uuid,\s+p_token text\s+\)\s+returns jsonb\s+language plpgsql\s+security invoker\s+set search_path = ''/,
  );
  assert.match(publish, /\(select auth\.uid\(\)\) is null\s+or not \(select private\.is_active_app_user\(\)\)/);
  assert.match(publish, /p_token !~ '\^\[A-Za-z0-9_-\]\{43,128\}\$'/);
  assert.match(publish, /v_public_link\.token = p_token[\s\S]*new_public_token_required/);
  assert.match(publish, /from public\.consolidated_reports as consolidated_reports[\s\S]*?for update;/);
  assert.match(publish, /v_consolidated_report\.status <> 'draft'/);
  assert.match(publish, /clients\.id = v_consolidated_report\.client_id[\s\S]*clients\.is_active = true[\s\S]*for update/);
  assert.match(
    publish,
    /20260812013000_consolidated_parent_lock_hardening[\s\S]*?select distinct candidate_reports\.id[\s\S]*?order by reports\.id asc\s+for update of reports;/,
  );
  assert.match(publish, /v_item_count < 2/);
  assert.match(publish, /reports\.status = 'published'/);
  assert.match(publish, /private\.build_consolidated_published_payload\(/);
  assert.match(publish, /Do not lock child rows directly[\s\S]*?any INSERT, UPDATE, or DELETE/);
  assert.doesNotMatch(publish, /for share;/);
  for (const table of [
    "consolidated_report_items",
    "report_platforms",
    "report_metrics",
    "report_lead_sources",
  ]) {
    assert.doesNotMatch(
      publish,
      new RegExp(
        `(?:from|join) public\\.${table}[^;]*\\bfor (?:share|update)\\b`,
        "i",
      ),
    );
  }
  assert.match(publish, /private\.build_consolidated_published_payload\(/);
  assert.match(publish, /client_name_snapshot = v_client\.name,[\s\S]*client_website_snapshot = v_client\.website/);
  assert.match(publish, /status = 'published',[\s\S]*published_payload = v_payload,[\s\S]*published_at = v_published_at/);
  assert.match(publish, /insert into public\.consolidated_report_public_links[\s\S]*on conflict \(consolidated_report_id\) do update[\s\S]*token = excluded\.token/);
  assert.match(publish, /'publishedAt', v_published_at/);
});

test("unpublish limpa somente o snapshot, retorna a draft e revoga o link", () => {
  assert.match(
    unpublish,
    /public\.unpublish_consolidated_report\(\s+p_consolidated_report_id uuid\s+\)\s+returns jsonb\s+language plpgsql\s+security invoker\s+set search_path = ''/,
  );
  assert.match(unpublish, /v_consolidated_report\.status <> 'published'/);
  assert.match(unpublish, /from public\.consolidated_report_public_links as public_links[\s\S]*for update;/);
  assert.match(unpublish, /is_active = false,[\s\S]*revoked_at = now\(\)/);
  assert.match(unpublish, /status = 'draft',[\s\S]*published_payload = null,[\s\S]*published_at = null/);
  assert.doesNotMatch(unpublish, /consolidated_report_items/);
});

test("regenerate troca o token na linha 1:1 sem tocar no snapshot", () => {
  assert.match(
    regenerate,
    /public\.regenerate_consolidated_report_public_link\(\s+p_consolidated_report_id uuid,\s+p_token text\s+\)\s+returns jsonb\s+language plpgsql\s+security invoker\s+set search_path = ''/,
  );
  assert.match(regenerate, /v_consolidated_report\.status <> 'published'\s+or v_consolidated_report\.published_payload is null/);
  assert.match(regenerate, /from public\.consolidated_report_public_links as public_links[\s\S]*for update;/);
  assert.match(regenerate, /v_public_link\.token = p_token[\s\S]*new_public_token_required/);
  assert.match(regenerate, /update public\.consolidated_report_public_links[\s\S]*token = p_token,[\s\S]*is_active = true,[\s\S]*expires_at = null,[\s\S]*revoked_at = null/);
  assert.doesNotMatch(
    regenerate,
    /update public\.consolidated_reports|consolidated_report_items/,
  );
});

test("ACLs mantÃªm helper privado e RPCs administrativas fora de anon/PUBLIC", () => {
  assert.match(
    migration,
    /revoke all on function private\.build_consolidated_published_payload\(uuid\)\s+from public, anon, authenticated;\s+grant execute on function private\.build_consolidated_published_payload\(uuid\)\s+to authenticated;/,
  );
  for (const signature of [
    "public.publish_consolidated_report(uuid, text)",
    "public.unpublish_consolidated_report(uuid)",
    "public.regenerate_consolidated_report_public_link(uuid, text)",
  ]) {
    const escapedSignature = signature.replace(/[().]/g, "\\$&").replace(" ", "\\s+");
    assert.match(
      migration,
      new RegExp(
        `revoke all on function ${escapedSignature}\\s+from public, anon;\\s+grant execute on function ${escapedSignature}\\s+to authenticated;`,
      ),
    );
  }
  assert.doesNotMatch(migration, /get_public_consolidated_report_payload/);
  assert.doesNotMatch(migration, /alter table|create table|create policy|grant all/i);
});
