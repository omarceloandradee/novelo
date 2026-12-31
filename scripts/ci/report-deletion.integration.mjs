import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";

const [, , mode, statusPath, databaseContainer] = process.argv;
assert.ok(["prepare-legacy", "validate"].includes(mode), "Use prepare-legacy or validate.");
assert.ok(statusPath && databaseContainer, "Pass the loopback Supabase status JSON path and DB container.");
const statusOutput = JSON.parse(readFileSync(statusPath, "utf8").replace(/^\uFEFF/, ""));
const local = statusOutput.env ?? statusOutput.result?.env ?? statusOutput;
const apiUrl = new URL(local.API_URL);
const dbUrl = new URL(local.DB_URL);
assert.equal(apiUrl.hostname, "127.0.0.1", "Supabase API must use the exact authorized IPv4 loopback host.");
assert.equal(dbUrl.hostname, "127.0.0.1", "Supabase DB must use the exact authorized IPv4 loopback host.");
assert.equal(apiUrl.protocol, "http:");
assert.equal(dbUrl.protocol, "postgresql:");
const isLocalDisposable = apiUrl.port === "55321" && dbUrl.port === "55322"
  && databaseContainer === "supabase_db_novelo-client-delete-ci";
const isGithubDisposable = process.env.GITHUB_ACTIONS === "true"
  && Boolean(process.env.GITHUB_RUN_ID)
  && apiUrl.port === "54321"
  && dbUrl.port === "54322"
  && /^supabase_db_novelo-ci-[a-z0-9]+$/.test(databaseContainer);
assert.ok(isLocalDisposable || isGithubDisposable,
  "Refusing non-disposable target: local tests require 55321/55322; GitHub CI requires its isolated novelo-ci stack.");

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

const legacy = {
  clients: [
    "00000000-0000-4000-8000-000000000101",
    "00000000-0000-4000-8000-000000000102",
    "00000000-0000-4000-8000-000000000103",
    "00000000-0000-4000-8000-000000000104",
  ],
  reports: [
    "00000000-0000-4000-8000-000000000201",
    "00000000-0000-4000-8000-000000000202",
    "00000000-0000-4000-8000-000000000203",
  ],
  consolidated: [
    "00000000-0000-4000-8000-000000000301",
    "00000000-0000-4000-8000-000000000302",
  ],
};

if (mode === "prepare-legacy") {
  assert.equal(sql("select count(*) from supabase_migrations.schema_migrations;"), "18",
    "Legacy fixtures must be inserted only on the 18-migration upgrade baseline.");
  assert.equal(sql("select to_regclass('private.report_publication_history') is null;"), "t");
  assert.equal(
    sql("select count(*) from public.clients where id in (" + legacy.clients.map((id) => "'" + id + "'").join(",") + ");"),
    "0",
    "Legacy fixture identifiers must be unused.",
  );
  const setup = [
    "begin;",
    "insert into public.clients (id,name,slug) values",
    "('00000000-0000-4000-8000-000000000101','Synthetic legacy published','report-delete-ci-legacy-monthly-published'),",
    "('00000000-0000-4000-8000-000000000102','Synthetic legacy completed','report-delete-ci-legacy-monthly-complete'),",
    "('00000000-0000-4000-8000-000000000103','Synthetic legacy consolidated published','report-delete-ci-legacy-consolidated-published'),",
    "('00000000-0000-4000-8000-000000000104','Synthetic legacy consolidated draft','report-delete-ci-legacy-consolidated-draft');",
    "insert into public.reports (id,client_id,period_start,status,client_name_snapshot) values",
    "('00000000-0000-4000-8000-000000000201','00000000-0000-4000-8000-000000000101','2044-01-01','published','Synthetic legacy published'),",
    "('00000000-0000-4000-8000-000000000202','00000000-0000-4000-8000-000000000102','2044-02-01','complete','Synthetic legacy completed'),",
    "('00000000-0000-4000-8000-000000000203','00000000-0000-4000-8000-000000000102','2044-03-01','draft','Synthetic legacy completed');",
    // Keep this migration-22 fixture's tokens distinct from the phase04-upgrade.sql tokens A-E.
    "insert into public.report_public_links (report_id,token,is_active,revoked_at) values",
    "('00000000-0000-4000-8000-000000000201',repeat('F',43),true,null),",
    "('00000000-0000-4000-8000-000000000202',repeat('G',43),false,now());",
    "insert into public.consolidated_reports (id,client_id,title,status,client_name_snapshot,published_payload,published_at) values",
    "('00000000-0000-4000-8000-000000000301','00000000-0000-4000-8000-000000000103','Synthetic legacy published','published','Synthetic legacy consolidated published','{\"version\":1,\"synthetic\":true}'::jsonb,now()),",
    "('00000000-0000-4000-8000-000000000302','00000000-0000-4000-8000-000000000104','Synthetic legacy draft','draft','Synthetic legacy consolidated draft',null,null);",
    "insert into public.consolidated_report_public_links (consolidated_report_id,token,is_active,revoked_at) values",
    "('00000000-0000-4000-8000-000000000301',repeat('H',43),true,null);",
    "commit;",
  ].join("\n");
  sql(setup);
  console.log("PASS: seeded synthetic legacy publication fixtures in the disposable stack");
  process.exit(0);
}

const publishableKey = local.ANON_KEY ?? local.PUBLISHABLE_KEY;
const serviceKey = local.SERVICE_ROLE_KEY ?? local.SECRET_KEY;
assert.ok(publishableKey && serviceKey, "Disposable local Supabase keys are unavailable.");

function localFetch(input, options) {
  const requestUrl = new URL(input instanceof Request ? input.url : input);
  assert.equal(requestUrl.origin, apiUrl.origin, "All test requests must remain on the disposable API.");
  return fetch(input, {
    ...options,
    redirect: "error",
    signal: options?.signal ?? AbortSignal.timeout(20000),
  });
}

const clientOptions = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: localFetch },
};
const rootClient = createClient(apiUrl.origin, serviceKey, clientOptions);
const anonClient = createClient(apiUrl.origin, publishableKey, clientOptions);
const users = [];
const clients = [];
const reports = [];
const consolidatedReports = [];
const storageObjects = [];
let suitePassed = false;

function ok(result, label) {
  assert.ok(!result.error, label + " failed (" + (result.error?.code ?? result.error?.statusCode ?? "unknown") + ").");
  return result.data;
}

async function identity(role, active = true) {
  const email = "report-delete-" + randomUUID() + "@example.test";
  const password = randomBytes(24).toString("hex");
  const created = await rootClient.auth.admin.createUser({ email, password, email_confirm: true });
  assert.ok(!created.error && created.data.user, "Create synthetic Auth user.");
  const userId = created.data.user.id;
  users.push(userId);
  sql("insert into public.user_access (user_id,role,is_active) values ('" + userId + "','" + role + "'," + active + ");");
  const client = createClient(apiUrl.origin, publishableKey, clientOptions);
  const signed = await client.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken: "XXXX.DUMMY.TOKEN.XXXX" },
  });
  ok(signed, "Sign in synthetic " + role);
  return { client, userId };
}

async function clientFixture(actor, name) {
  const id = randomUUID();
  ok(await actor.rpc("save_client_details", {
    p_client_id: id,
    p_create: true,
    p_name: name,
    p_slug_base: "report-delete-" + id,
    p_website: null,
    p_primary_color: "#D5FF44",
    p_is_active: true,
    p_platform_ids: [],
    p_new_logo_path: null,
    p_remove_logo: false,
  }), "Create synthetic client");
  clients.push(id);
  return id;
}

async function monthly(actor, clientId, month, status = "draft") {
  const id = ok(await actor.rpc("create_monthly_report", {
    p_client_id: clientId,
    p_period_start: month + "-01",
  }), "Create synthetic monthly report");
  reports.push(id);
  if (status === "complete" || status === "published") {
    ok(await actor.from("reports").update({ status: "complete" }).eq("id", id), "Complete synthetic monthly report");
  }
  if (status === "published") await publishMonthly(actor, id);
  return id;
}

async function publishMonthly(actor, id) {
  return ok(await actor.rpc("publish_report", {
    p_report_id: id,
    p_token: randomBytes(32).toString("base64url"),
  }), "Publish synthetic report").token;
}

async function eligibility(actor, type, id) {
  return ok(await actor.rpc("check_report_deletion_eligibility", {
    p_record_type: type,
    p_record_id: id,
  }), "Check report deletion eligibility");
}

async function blocked(actor, type, id, message) {
  const result = await actor.rpc("delete_report_if_eligible", {
    p_record_type: type,
    p_record_id: id,
  });
  assert.ok(result.error, "Deletion should be blocked.");
  if (message) assert.ok(result.error.message.includes(message), "Deletion block reason must match.");
}

async function consolidatedDraft(actor, clientId, title, reportIds) {
  const id = ok(await actor.rpc("create_consolidated_report_draft", {
    p_client_id: clientId,
    p_title: title,
    p_report_ids: reportIds,
  }), "Create synthetic consolidated draft");
  consolidatedReports.push(id);
  return id;
}

function auditCount(actorId, type, id, clientId, status) {
  return sql(
    "select count(*) from private.report_deletion_audit where actor_user_id='" + actorId +
      "' and operation='delete' and record_type='" + type + "' and record_id='" + id +
      "' and client_id='" + clientId + "' and previous_status='" + status + "';",
  );
}

async function directDeleteDenied(actor, type, id) {
  const table = type === "monthly" ? "reports" : "consolidated_reports";
  const deleted = await actor.from(table).delete().eq("id", id).select("id");
  assert.ok(deleted.error, "Data API DELETE must be denied for " + table + ".");
  assert.equal(ok(await actor.from(table).select("id").eq("id", id), "Verify direct DELETE denial").length, 1);
}

async function verifyLegacy(admin) {
  const legacyRows = sql(
    "select count(*) from public.reports where id in (" + legacy.reports.map((id) => "'" + id + "'").join(",") + ") union all select count(*) from public.consolidated_reports where id in (" + legacy.consolidated.map((id) => "'" + id + "'").join(",") + ");",
  );
  if (legacyRows === "0\n0") {
    console.log("INFO: no legacy backfill fixtures are present; only the upgrade path asserts legacy publication classification.");
    return;
  }
  assert.equal(legacyRows, "3\n2", "All exact legacy backfill fixtures must be present together.");
  assert.equal(await eligibility(admin.client, "monthly", "00000000-0000-4000-8000-000000000201"), "published");
  assert.equal(await eligibility(admin.client, "monthly", "00000000-0000-4000-8000-000000000202"), "legacy_unknown");
  assert.equal(await eligibility(admin.client, "monthly", "00000000-0000-4000-8000-000000000203"), "legacy_unknown");
  assert.equal(await eligibility(admin.client, "consolidated", "00000000-0000-4000-8000-000000000301"), "published");
  assert.equal(await eligibility(admin.client, "consolidated", "00000000-0000-4000-8000-000000000302"), "legacy_unknown");
  assert.equal(sql(
    "select count(*) from private.report_publication_history where record_id in (" +
    legacy.reports.map((id) => "'" + id + "'").concat(legacy.consolidated.map((id) => "'" + id + "'")).join(",") + ");",
  ), "5");
  console.log("PASS: conservative backfill of pre-migration publication history");
}

async function raceAgainstConsolidatedLink(admin, clientId, reportId) {
  const parentId = randomUUID();
  consolidatedReports.push(parentId);
  sql("insert into public.consolidated_reports (id,client_id,title,client_name_snapshot) select '" +
    parentId + "',id,'Synthetic concurrency fixture',name from public.clients where id='" + clientId + "';");
  const childInsert = spawn("docker", [
    "exec", "-i", databaseContainer, "psql", "-XqAt", "-U", "postgres", "-d", "postgres",
    "-v", "ON_ERROR_STOP=1",
  ], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
  let stdout = "";
  childInsert.stdout.setEncoding("utf8");
  childInsert.stdout.on("data", (chunk) => { stdout += chunk; });
  const insertDone = new Promise((resolve, reject) => {
    childInsert.once("close", (code) => code === 0 ? resolve() : reject(new Error("Concurrent SQL fixture failed.")));
    childInsert.once("error", reject);
  });
  childInsert.stdin.end(
    "begin; select id from public.reports where id='" + reportId +
    "' for key share; select 'LOCKED'; select pg_sleep(0.8); insert into public.consolidated_report_items (consolidated_report_id,report_id,client_id) values ('" +
    parentId + "','" + reportId + "','" + clientId + "'); commit;",
  );
  for (let i = 0; i < 40 && !stdout.includes("LOCKED"); i += 1) await delay(50);
  assert.ok(stdout.includes("LOCKED"), "Concurrent transaction must acquire the FK key-share lock.");
  await blocked(admin.client, "monthly", reportId, "report_linked_to_consolidated");
  await insertDone;
  assert.equal(sql("select count(*) from public.consolidated_report_items where report_id='" + reportId + "';"), "1");
  console.log("PASS: FK and parent locks serialize deletion against a consolidated-item insert");
}

async function cleanupRuntimeFixtures() {
  if (storageObjects.length) await rootClient.storage.from("client-logos").remove(storageObjects);
  const uuidList = (values) => values.length ? values.map((id) => "'" + id + "'::uuid").join(",") : "null::uuid";
  sql(
    "delete from private.report_deletion_audit where record_id in (" + uuidList([...reports, ...consolidatedReports]) + ");" +
    "delete from private.report_publication_history where record_id in (" + uuidList([...reports, ...consolidatedReports]) + ");" +
    "delete from public.consolidated_reports where id in (" + uuidList(consolidatedReports) + ");" +
    "delete from public.reports where id in (" + uuidList(reports) + ");" +
    "delete from public.clients where id in (" + uuidList(clients) + ");",
  );
  for (const id of users) await rootClient.auth.admin.deleteUser(id);
}

async function main() {
  const expectedMigrationCount = readdirSync("supabase/migrations").filter((name) => /^\d+_.+\.sql$/.test(name)).length;
  assert.equal(sql("select count(*) from supabase_migrations.schema_migrations;"), String(expectedMigrationCount),
    "Disposable DB must contain all current migrations.");
  const admin = await identity("admin");
  const member = await identity("member");
  const inactiveAdmin = await identity("admin", false);
  await verifyLegacy(admin);

  const clientId = await clientFixture(admin.client, "Synthetic report deletion client");
  const draftId = await monthly(admin.client, clientId, "2046-01", "draft");
  const completeId = await monthly(admin.client, clientId, "2046-02", "complete");
  assert.equal(await eligibility(admin.client, "monthly", draftId), "eligible");
  assert.equal(await eligibility(admin.client, "monthly", completeId), "eligible");
  await directDeleteDenied(admin.client, "monthly", draftId);
  await directDeleteDenied(member.client, "monthly", draftId);
  for (const actor of [member.client, inactiveAdmin.client, anonClient]) {
    assert.ok((await actor.rpc("check_report_deletion_eligibility", {
      p_record_type: "monthly", p_record_id: draftId,
    })).error);
    assert.ok((await actor.rpc("delete_report_if_eligible", {
      p_record_type: "monthly", p_record_id: draftId,
    })).error);
  }
  console.log("PASS: active-admin-only RPC authorization and direct Data API DELETE denial");

  assert.equal(ok(await admin.client.rpc("delete_report_if_eligible", {
    p_record_type: "monthly", p_record_id: draftId,
  }), "Delete draft report"), draftId);
  assert.equal(auditCount(admin.userId, "monthly", draftId, clientId, "draft"), "1");
  assert.equal(ok(await admin.client.rpc("delete_report_if_eligible", {
    p_record_type: "monthly", p_record_id: completeId,
  }), "Delete completed report"), completeId);
  assert.equal(auditCount(admin.userId, "monthly", completeId, clientId, "complete"), "1");
  console.log("PASS: never-published draft and completed monthly deletion with transactional audit");

  const pubClientId = await clientFixture(admin.client, "Synthetic publication client");
  const publishedId = await monthly(admin.client, pubClientId, "2046-03", "complete");
  const token1 = await publishMonthly(admin.client, publishedId);
  assert.ok(ok(await anonClient.rpc("get_public_report_payload", { p_token: token1 }), "Read published monthly report"));
  const monthlySnapshotHash = sql(
    "select md5(last_published_snapshot::text) from private.report_publication_history where record_type='monthly' and record_id='" + publishedId + "';",
  );
  assert.ok(monthlySnapshotHash);
  await directDeleteDenied(admin.client, "monthly", publishedId);
  await blocked(admin.client, "monthly", publishedId, "report_published_protected");
  ok(await admin.client.rpc("unpublish_report", { p_report_id: publishedId }), "Unpublish monthly report");
  assert.equal(ok(await anonClient.rpc("get_public_report_payload", { p_token: token1 }), "Check revoked monthly link"), null);
  assert.equal(sql(
    "select md5(last_published_snapshot::text) from private.report_publication_history where record_type='monthly' and record_id='" + publishedId + "';",
  ), monthlySnapshotHash, "Unpublishing must retain the exact monthly snapshot.");
  assert.equal(sql("select (history_state='ever_published' and last_published_snapshot is not null)::text from private.report_publication_history where record_type='monthly' and record_id='" + publishedId + "';"), "true");
  assert.equal(await eligibility(admin.client, "monthly", publishedId), "ever_published");
  await blocked(admin.client, "monthly", publishedId, "report_previously_published");
  const token2 = await publishMonthly(admin.client, publishedId);
  assert.ok(ok(await anonClient.rpc("get_public_report_payload", { p_token: token2 }), "Verify monthly republication"));
  console.log("PASS: monthly link revocation, snapshot retention, deletion block after unpublish and republication");

  const sourceIds = [
    publishedId,
    await monthly(admin.client, pubClientId, "2046-04", "published"),
    await monthly(admin.client, pubClientId, "2046-05", "published"),
    await monthly(admin.client, pubClientId, "2046-06", "published"),
  ];
  const deletableConsolidatedId = await consolidatedDraft(admin.client, pubClientId, "Synthetic deletable consolidated", sourceIds.slice(0, 2));
  assert.equal(await eligibility(admin.client, "consolidated", deletableConsolidatedId), "eligible");
  await directDeleteDenied(admin.client, "consolidated", deletableConsolidatedId);
  await directDeleteDenied(member.client, "consolidated", deletableConsolidatedId);
  assert.equal(ok(await admin.client.rpc("delete_report_if_eligible", {
    p_record_type: "consolidated", p_record_id: deletableConsolidatedId,
  }), "Delete never-published consolidated"), deletableConsolidatedId);
  assert.equal(auditCount(admin.userId, "consolidated", deletableConsolidatedId, pubClientId, "draft"), "1");
  assert.equal(ok(await admin.client.from("reports").select("id").in("id", sourceIds.slice(0, 2)), "Retain source reports").length, 2);
  console.log("PASS: never-published consolidated deletion retains monthly source reports");

  const protectedConsolidatedId = await consolidatedDraft(admin.client, pubClientId, "Synthetic published consolidated", sourceIds.slice(2, 4));
  const publishedConsolidated = ok(await admin.client.rpc("publish_consolidated_report", {
    p_consolidated_report_id: protectedConsolidatedId,
    p_token: randomBytes(32).toString("base64url"),
  }), "Publish consolidated report");
  const consolidatedToken = publishedConsolidated.token;
  const consolidatedSnapshotHash = sql(
    "select md5(last_published_snapshot::text) from private.report_publication_history where record_type='consolidated' and record_id='" + protectedConsolidatedId + "';",
  );
  assert.ok(consolidatedSnapshotHash);
  assert.ok(ok(await anonClient.rpc("get_public_consolidated_report_payload", {
    p_token: consolidatedToken,
  }), "Read public consolidated report"));
  await blocked(admin.client, "consolidated", protectedConsolidatedId, "consolidated_report_published_protected");
  ok(await admin.client.rpc("unpublish_consolidated_report", {
    p_consolidated_report_id: protectedConsolidatedId,
  }), "Unpublish consolidated report");
  assert.equal(ok(await anonClient.rpc("get_public_consolidated_report_payload", {
    p_token: consolidatedToken,
  }), "Check revoked consolidated link"), null);
  assert.equal(sql(
    "select md5(last_published_snapshot::text) from private.report_publication_history where record_type='consolidated' and record_id='" + protectedConsolidatedId + "';",
  ), consolidatedSnapshotHash, "Unpublishing must retain the exact consolidated snapshot.");
  assert.equal(sql("select (history_state='ever_published' and last_published_snapshot is not null)::text from private.report_publication_history where record_type='consolidated' and record_id='" + protectedConsolidatedId + "';"), "true");
  assert.equal(await eligibility(admin.client, "consolidated", protectedConsolidatedId), "ever_published");
  await blocked(admin.client, "consolidated", protectedConsolidatedId, "consolidated_report_previously_published");
  assert.equal(ok(await admin.client.from("reports").select("id").in("id", sourceIds.slice(2, 4)), "Retain protected sources").length, 2);
  console.log("PASS: consolidated snapshot retention, link revocation and deletion block after unpublish");

  const raceClientId = await clientFixture(admin.client, "Synthetic concurrency client");
  const raceReportId = await monthly(admin.client, raceClientId, "2047-01", "complete");
  await raceAgainstConsolidatedLink(admin, raceClientId, raceReportId);
  assert.equal(await eligibility(admin.client, "monthly", raceReportId), "linked_to_consolidated");

  const logoClientId = await clientFixture(admin.client, "Synthetic report logo reference client");
  const logoPath = logoClientId + "/synthetic-report-logo.png";
  ok(await admin.client.storage.from("client-logos").upload(
    logoPath,
    Buffer.from("synthetic-only-logo-bytes"),
    { contentType: "image/png", upsert: false },
  ), "Upload synthetic logo");
  storageObjects.push(logoPath);
  ok(await admin.client.from("clients").update({ logo_url: logoPath }).eq("id", logoClientId), "Attach synthetic logo");
  const logoReportId = await monthly(admin.client, logoClientId, "2047-02", "complete");
  ok(await admin.client.rpc("delete_report_if_eligible", {
    p_record_type: "monthly", p_record_id: logoReportId,
  }), "Delete report with client-owned logo reference");
  const logo = ok(await admin.client.storage.from("client-logos").download(logoPath), "Confirm referenced logo remains");
  assert.ok(logo.size > 0);
  console.log("PASS: report deletion preserves Storage object still referenced by its client");

  assert.equal(sql(
    "select count(*) from private.report_deletion_audit where actor_user_id='" + admin.userId +
    "' and record_id in ('" + draftId + "','" + completeId + "','" + deletableConsolidatedId + "','" + logoReportId + "');",
  ), "4");
  assert.equal(sql("select count(*) from private.report_deletion_audit where record_id='" + publishedId + "';"), "0");
  assert.equal(sql(
    "select (not has_table_privilege('authenticated','private.report_deletion_audit','select') and not has_table_privilege('authenticated','private.report_deletion_audit','insert') and not has_table_privilege('authenticated','private.report_deletion_audit','update') and not has_table_privilege('authenticated','private.report_deletion_audit','delete'))::text;",
  ), "true", "Authenticated users cannot read or mutate deletion audit rows.");
  assert.ok((await member.client.rpc("check_report_deletion_eligibility", {
    p_record_type: "monthly", p_record_id: publishedId,
  })).error, "Members must not access the administrative eligibility surface.");
  console.log("PASS: audit is written only for successful deletions and is inaccessible to ordinary members");

  suitePassed = true;
  console.log("PASS: report-deletion integration suite");
}

try {
  await main();
} finally {
  if (mode === "validate" && suitePassed) {
    await cleanupRuntimeFixtures();
    sql(
      "delete from private.report_deletion_audit where record_id in (" + legacy.reports.map((id) => "'" + id + "'").concat(legacy.consolidated.map((id) => "'" + id + "'")).join(",") + ");" +
      "delete from private.report_publication_history where record_id in (" + legacy.reports.map((id) => "'" + id + "'").concat(legacy.consolidated.map((id) => "'" + id + "'")).join(",") + ");" +
      "delete from public.consolidated_reports where id in (" + legacy.consolidated.map((id) => "'" + id + "'").join(",") + ");" +
      "delete from public.reports where id in (" + legacy.reports.map((id) => "'" + id + "'").join(",") + ");" +
      "delete from public.clients where id in (" + legacy.clients.map((id) => "'" + id + "'").join(",") + ");",
    );
  } else if (mode === "validate") {
    await cleanupRuntimeFixtures();
  }
}
