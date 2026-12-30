import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";

const [, , statusPath, databaseContainer] = process.argv;
assert.ok(statusPath && databaseContainer, "Pass a disposable Supabase status JSON path and DB container.");
const statusOutput = JSON.parse(readFileSync(statusPath, "utf8").replace(/^\uFEFF/, ""));
const local = statusOutput.env ?? statusOutput.result?.env ?? statusOutput;
const apiUrl = new URL(local.API_URL);
const dbUrl = new URL(local.DB_URL);
assert.equal(apiUrl.hostname, "127.0.0.1");
assert.equal(dbUrl.hostname, "127.0.0.1");
assert.equal(apiUrl.port, "54321");
assert.equal(dbUrl.port, "54322");
assert.match(databaseContainer, /^supabase_db_novelo-ci-[a-z0-9]+$/);
assert.equal(process.env.GITHUB_ACTIONS, "true", "This integration test runs only in the isolated GitHub Supabase stack.");

function sql(statement) {
  return execFileSync("docker", [
    "exec", "-i", databaseContainer, "psql", "-XqAt", "-U", "postgres", "-d", "postgres",
    "-v", "ON_ERROR_STOP=1",
  ], {
    input: statement,
    encoding: "utf8",
    windowsHide: true,
    stdio: ["pipe", "pipe", "pipe"],
  }).trim();
}

const expectedMigrationCount = readdirSync("supabase/migrations").filter((name) => /^\d+_.+\.sql$/.test(name)).length;
assert.equal(sql("select count(*) from supabase_migrations.schema_migrations;"), String(expectedMigrationCount));
assert.equal(sql(`select count(*) from pg_policies
  where policyname like 'Demo anonymous users can read %'
    and cmd = 'SELECT'
    and roles @> array['authenticated']::name[];`), "15",
"Demo migration must create only the 14 application read policies and the client-logo Storage read policy.");
assert.equal(sql(`select count(*) from pg_policies
  where policyname in ('Demo sessions cannot write profiles', 'Demo sessions cannot write user avatars')
    and permissive = 'RESTRICTIVE'
    and cmd = 'ALL'
    and roles @> array['authenticated']::name[];`), "2",
"Demo sessions must be restricted from profile and avatar writes despite existing self-service policies.");

const clientId = randomUUID();
const extraClientId = randomUUID();
const clientSlug = `synthetic-demo-rls-${clientId}`;
const extraClientSlug = `synthetic-demo-rls-${extraClientId}`;
const result = sql(`
begin;
insert into public.clients (id, name, slug, is_active)
values ('${clientId}', 'Synthetic demo RLS fixture', '${clientSlug}', true);
update private.demo_access_settings set is_enabled = true where singleton = true;
do $$
begin
  if not has_table_privilege('authenticated', 'storage.objects', 'INSERT') then
    raise exception 'The Storage write check requires the normal authenticated INSERT grant';
  end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"99999999-9999-4999-8999-999999999999","role":"authenticated","is_anonymous":true}', true);
do $$
declare
  visible_clients integer;
  updated_rows integer := 0;
  deleted_rows integer := 0;
  inserted_rows integer := 0;
  avatar_rows integer := 0;
begin
  if not private.is_demo_readonly_session() then raise exception 'Demo RLS gate did not accept an enabled anonymous session'; end if;
  if private.is_active_app_user() then raise exception 'Anonymous demo session unexpectedly passed the active app-user check'; end if;
  select count(*) into visible_clients from public.clients where id = '${clientId}';
  if visible_clients <> 1 then raise exception 'Anonymous demo session cannot read an allowed synthetic client'; end if;
  begin
    update public.clients set name = name where id = '${clientId}';
    get diagnostics updated_rows = row_count;
  exception when insufficient_privilege then updated_rows := 0;
  end;
  begin
    delete from public.clients where id = '${clientId}';
    get diagnostics deleted_rows = row_count;
  exception when insufficient_privilege then deleted_rows := 0;
  end;
  begin
    insert into public.clients (id, name, slug, is_active)
    values ('${extraClientId}', 'Must not persist', '${extraClientSlug}', true);
    get diagnostics inserted_rows = row_count;
  exception when insufficient_privilege then inserted_rows := 0;
  end;
  begin
    insert into storage.objects (bucket_id, name, owner_id, metadata)
    values (
      'user-avatars',
      '99999999-9999-4999-8999-999999999999/demo-readonly-blocked.png',
      '99999999-9999-4999-8999-999999999999',
      '{}'::jsonb
    );
    get diagnostics avatar_rows = row_count;
  exception when insufficient_privilege then avatar_rows := 0;
  end;
  if updated_rows <> 0 or deleted_rows <> 0 or inserted_rows <> 0 or avatar_rows <> 0 then
    raise exception 'Anonymous demo write succeeded: client update %, delete %, insert %, avatar insert %', updated_rows, deleted_rows, inserted_rows, avatar_rows;
  end if;
end $$;
rollback;
select 'PASS: enabled anonymous demo session reads synthetic data; app-data and avatar writes are denied; fixture rolled back';
`);
assert.match(result, /PASS: enabled anonymous demo session reads synthetic data/);
console.log("PASS: demo RLS exposes authenticated anonymous sessions to approved reads only; app-data and avatar writes are denied");
