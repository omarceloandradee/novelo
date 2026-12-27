import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";

const [, , statusPath, databaseContainer] = process.argv;
assert.ok(statusPath && databaseContainer, "Pass a local Supabase status JSON path and database container.");
const statusText = readFileSync(statusPath, "utf8").replace(/^\uFEFF/, "");
const statusOutput = JSON.parse(statusText);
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

const publishableKey = local.ANON_KEY ?? local.PUBLISHABLE_KEY;
const localServiceKey = local.SERVICE_ROLE_KEY ?? local.SECRET_KEY;
assert.ok(publishableKey && localServiceKey, "Local Supabase test keys are required.");

function loopbackFetch(input, options) {
  const url = new URL(input instanceof Request ? input.url : input);
  assert.equal(url.origin, apiUrl.origin, "Test requests must remain on the disposable local API.");
  return fetch(input, {
    ...options,
    redirect: "error",
    signal: options?.signal ?? AbortSignal.timeout(15_000),
  });
}

const clientOptions = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: loopbackFetch },
};
const anonymous = createClient(apiUrl.origin, publishableKey, clientOptions);
const localAdmin = createClient(apiUrl.origin, localServiceKey, clientOptions);
const createdUserIds = [];
const createdClientIds = [];
const storage = [];

function ok(result, label) {
  assert.ok(!result.error, `${label} failed (${result.error?.code ?? result.error?.statusCode ?? "unknown"}).`);
  return result.data;
}

function sql(statement) {
  return execFileSync("docker", [
    "exec", "-i", databaseContainer, "psql", "-XqAt", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1",
  ], { input: statement, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
}

async function createIdentity(role, active = true) {
  const email = `delete-ci-${randomUUID()}@example.test`;
  const password = randomBytes(24).toString("hex");
  const { data, error } = await localAdmin.auth.admin.createUser({ email, password, email_confirm: true });
  assert.ok(!error && data.user, "Create synthetic local Auth identity.");
  const userId = data.user.id;
  createdUserIds.push(userId);
  sql(`insert into public.user_access (user_id, role, is_active) values ('${userId}', '${role}', ${active});`);
  const client = createClient(apiUrl.origin, publishableKey, clientOptions);
  const signedIn = ok(await client.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken: "XXXX.DUMMY.TOKEN.XXXX" },
  }), `Sign in synthetic ${role}`);
  assert.equal(signedIn.user.id, userId);
  return { client, userId };
}

async function createClientFixture(actor, { clientId = randomUUID(), name, isActive = true, platforms = [], logoPath = null }) {
  const id = clientId;
  const result = ok(await actor.rpc("save_client_details", {
    p_client_id: id,
    p_create: true,
    p_name: name,
    p_slug_base: `delete-ci-${id}`,
    p_website: null,
    p_primary_color: null,
    p_is_active: isActive,
    p_platform_ids: platforms,
    p_new_logo_path: logoPath,
    p_remove_logo: false,
  }), "Create synthetic client fixture");
  assert.equal(result, null);
  createdClientIds.push(id);
  return id;
}

function deletionResult(data) {
  assert.ok(Array.isArray(data) && data.length === 1);
  return data[0];
}

async function createReport(actor, clientId, month, status) {
  const reportId = ok(await actor.rpc("create_monthly_report", {
    p_client_id: clientId,
    p_period_start: `${month}-01`,
  }), `Create synthetic ${status} report`);
  if (status === "complete" || status === "published") {
    ok(await actor.from("reports").update({ status: "complete" }).eq("id", reportId), "Complete synthetic report");
  }
  if (status === "published") {
    ok(await actor.rpc("publish_report", {
      p_report_id: reportId,
      p_token: randomBytes(32).toString("base64url"),
    }), "Publish synthetic report");
  }
  return reportId;
}

async function assertBlocked(actor, clientId) {
  assert.equal(ok(await actor.rpc("check_client_deletion_eligibility", { p_client_id: clientId }), "Check protected client"), "has_reports");
  const result = deletionResult(ok(await actor.rpc("delete_client_if_eligible", { p_client_id: clientId }), "Try protected client deletion"));
  assert.equal(result.deletion_status, "has_reports");
  assert.equal(ok(await actor.from("clients").select("id").eq("id", clientId), "Confirm protected client remains").length, 1);
}

async function raceReportCreation(actor, clientId) {
  const periodStart = "2049-11-01";
  const psql = spawn("docker", [
    "exec", "-i", databaseContainer, "psql", "-XqAt", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1",
  ], { stdio: ["pipe", "pipe", "pipe"] });
  let stdout = "";
  psql.stdout.setEncoding("utf8");
  psql.stdout.on("data", (chunk) => { stdout += chunk; });
  const transactionClosed = new Promise((resolve, reject) => {
    psql.once("close", (code) => code === 0 ? resolve() : reject(new Error(`Synthetic race transaction failed (${code}).`)));
    psql.once("error", reject);
  });
  psql.stdin.end(`begin; select id from public.clients where id = '${clientId}' for key share; select 'LOCKED'; select pg_sleep(0.8); insert into public.reports(client_id, period_start, client_name_snapshot) select clients.id, '${periodStart}', clients.name from public.clients as clients where clients.id = '${clientId}'; select pg_sleep(0.3); commit;`);

  for (let attempt = 0; attempt < 40 && !stdout.includes("LOCKED"); attempt += 1) await delay(50);
  assert.match(stdout, /LOCKED/, "The concurrent report transaction acquired the client FK lock.");
  const pendingDelete = actor.rpc("delete_client_if_eligible", { p_client_id: clientId });
  const result = deletionResult(ok(await pendingDelete, "Deletion concurrent with report creation"));
  assert.equal(result.deletion_status, "has_reports");
  await transactionClosed;
  assert.equal(ok(await actor.from("reports").select("id").eq("client_id", clientId), "Verify concurrent report persisted").length, 1);
}

async function main() {
  const admin = await createIdentity("admin");
  const member = await createIdentity("member");
  const inactiveAdmin = await createIdentity("admin", false);
  const unassignedUser = await localAdmin.auth.admin.createUser({
    email: `delete-ci-${randomUUID()}@example.test`,
    password: randomBytes(24).toString("hex"),
    email_confirm: true,
  });
  assert.ok(!unassignedUser.error && unassignedUser.data.user);
  createdUserIds.push(unassignedUser.data.user.id);

  const platform = ok(await admin.client.from("platforms").select("id").eq("is_active", true).limit(1), "Read synthetic platform catalog")[0];
  assert.ok(platform, "The local schema must have a platform catalog row.");

  const configuredClient = await createClientFixture(admin.client, {
    name: `Cliente elegível ${randomUUID()}`,
    platforms: [platform.id],
  });
  const sourceId = ok(await admin.client.rpc("create_client_lead_source", {
    p_client_id: configuredClient,
    p_name: "Origem sintética de exclusão",
    p_slug_base: `origem-delete-${randomUUID()}`,
  }), "Create synthetic lead source");
  assert.equal(ok(await admin.client.rpc("check_client_deletion_eligibility", { p_client_id: configuredClient }), "Check configured client"), "eligible");

  const directDelete = await admin.client.from("clients").delete().eq("id", configuredClient).select("id");
  assert.ok(directDelete.error || directDelete.data?.length === 0, "The Data API must not expose direct client DELETE.");
  assert.equal(ok(await admin.client.from("clients").select("id").eq("id", configuredClient), "Confirm Data API delete denial").length, 1);

  for (const actor of [anonymous, member.client, inactiveAdmin.client]) {
    assert.ok((await actor.rpc("check_client_deletion_eligibility", { p_client_id: configuredClient })).error, "Only an active admin can check eligibility.");
    assert.ok((await actor.rpc("delete_client_if_eligible", { p_client_id: configuredClient })).error, "Only an active admin can delete clients.");
  }

  const platformCount = ok(await admin.client.from("client_platforms").select("id").eq("client_id", configuredClient), "Read client platform config").length;
  const metricCount = ok(await admin.client.from("client_metrics").select("id, client_platforms!inner(client_id)").eq("client_platforms.client_id", configuredClient), "Read cloned metrics").length;
  assert.ok(platformCount > 0 && metricCount > 0 && sourceId, "Platform, metrics, and lead source setup should exist before deletion.");
  const deletedConfigured = deletionResult(ok(await admin.client.rpc("delete_client_if_eligible", { p_client_id: configuredClient }), "Delete active configured client"));
  assert.equal(deletedConfigured.deletion_status, "deleted");
  assert.deepEqual(ok(await admin.client.from("client_platforms").select("id").eq("client_id", configuredClient), "Verify platform configuration cascade"), []);
  assert.deepEqual(ok(await admin.client.from("client_lead_sources").select("id").eq("client_id", configuredClient), "Verify lead-source cascade"), []);

  const inactiveClient = await createClientFixture(admin.client, {
    name: `Cliente inativo ${randomUUID()}`,
    isActive: false,
  });
  const deletedInactive = deletionResult(ok(await admin.client.rpc("delete_client_if_eligible", { p_client_id: inactiveClient }), "Delete inactive client without reports"));
  assert.equal(deletedInactive.deletion_status, "deleted");

  const blockedStates = [
    ["draft", "2040-01"],
    ["complete", "2040-02"],
    ["published", "2040-03"],
  ];
  for (const [status, month] of blockedStates) {
    const clientId = await createClientFixture(admin.client, { name: `Cliente ${status} ${randomUUID()}` });
    const reportId = await createReport(admin.client, clientId, month, status);
    let token = null;
    if (status === "published") {
      token = ok(await admin.client.from("report_public_links").select("token").eq("report_id", reportId).single(), "Read synthetic public-link token").token;
    }
    await assertBlocked(admin.client, clientId);
    const retainedReport = ok(await admin.client.from("reports").select("id, status").eq("id", reportId).single(), "Verify report retained");
    assert.equal(retainedReport.status, status === "draft" ? "draft" : status);
    if (token) {
      const retainedLink = ok(await admin.client.from("report_public_links").select("token, is_active").eq("report_id", reportId).single(), "Verify public link retained");
      assert.equal(retainedLink.token, token);
      assert.equal(ok(await anonymous.rpc("get_public_report_payload", { p_token: token }), "Verify published snapshot remains available").report.status, "published");
    }
  }

  const consolidatedOnlyClient = await createClientFixture(admin.client, { name: `Cliente consolidado ${randomUUID()}` });
  const consolidatedReportIds = [
    await createReport(admin.client, consolidatedOnlyClient, "2040-04", "published"),
    await createReport(admin.client, consolidatedOnlyClient, "2040-05", "published"),
  ];
  const consolidatedId = ok(await admin.client.rpc("create_consolidated_report_draft", {
    p_client_id: consolidatedOnlyClient,
    p_title: "Consolidado sintético protegido",
    p_report_ids: consolidatedReportIds,
  }), "Create synthetic consolidated report");
  const consolidatedToken = randomBytes(32).toString("base64url");
  ok(await admin.client.rpc("publish_consolidated_report", {
    p_consolidated_report_id: consolidatedId,
    p_token: consolidatedToken,
  }), "Publish synthetic consolidated report");
  const consolidatedSnapshot = ok(await admin.client.from("consolidated_reports")
    .select("status, published_payload, client_name_snapshot")
    .eq("id", consolidatedId)
    .single(), "Read synthetic consolidated snapshot");
  const publicConsolidatedSnapshot = ok(await anonymous.rpc("get_public_consolidated_report_payload", {
    p_token: consolidatedToken,
  }), "Read synthetic published consolidated snapshot");
  await assertBlocked(admin.client, consolidatedOnlyClient);
  assert.deepEqual(ok(await admin.client.from("consolidated_reports")
    .select("status, published_payload, client_name_snapshot")
    .eq("id", consolidatedId)
    .single(), "Verify consolidated snapshot retained"), consolidatedSnapshot);
  assert.deepEqual(ok(await anonymous.rpc("get_public_consolidated_report_payload", {
    p_token: consolidatedToken,
  }), "Verify public consolidated snapshot retained"), publicConsolidatedSnapshot);
  assert.equal(consolidatedSnapshot.status, "published");

  const raceClient = await createClientFixture(admin.client, { name: `Cliente corrida ${randomUUID()}` });
  await raceReportCreation(admin.client, raceClient);

  const logoClientId = randomUUID();
  const logoPath = `${logoClientId}/logo-${randomUUID()}.png`;
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2XcAAAAASUVORK5CYII=", "base64");
  storage.push({ client: admin.client, path: logoPath });
  ok(await admin.client.storage.from("client-logos").upload(logoPath, png, { contentType: "image/png" }), "Upload synthetic client logo");
  const logoClient = await createClientFixture(admin.client, { clientId: logoClientId, name: `Cliente com logo ${randomUUID()}`, logoPath });
  const otherClient = await createClientFixture(admin.client, { name: `Cliente referência de logo ${randomUUID()}` });
  sql(`update public.clients set logo_url = '${logoPath}' where id = '${otherClient}';`);
  const deletedLogoClient = deletionResult(ok(await admin.client.rpc("delete_client_if_eligible", { p_client_id: logoClient }), "Delete eligible client with synthetic logo"));
  assert.equal(deletedLogoClient.deletion_status, "deleted");
  assert.ok(deletedLogoClient.cleanup_job_id);
  const logoRefs = ok(await admin.client.from("clients").select("id").eq("logo_url", logoPath), "Check shared logo references");
  assert.deepEqual(logoRefs.map(({ id }) => id), [otherClient]);
  assert.ok((await admin.client.storage.from("client-logos").download(logoPath)).data, "A referenced Storage object must remain available.");
  ok(await admin.client.rpc("finish_client_logo_cleanup_job", {
    p_job_id: deletedLogoClient.cleanup_job_id,
    p_failure_code: "logo_still_referenced",
  }), "Retain referenced logo cleanup job");
  ok(await admin.client.from("clients").update({ logo_url: null }).eq("id", otherClient), "Remove synthetic reference from remaining client");
  ok(await admin.client.storage.from("client-logos").remove([logoPath]), "Remove now unreferenced synthetic logo");
  ok(await admin.client.rpc("finish_client_logo_cleanup_job", { p_job_id: deletedLogoClient.cleanup_job_id }), "Complete logo cleanup job");
  assert.ok((await admin.client.storage.from("client-logos").download(logoPath)).error, "Unreferenced logo is removed through Storage.");

  assert.equal(sql("select has_table_privilege('authenticated', 'public.clients', 'DELETE');"), "f");
  assert.equal(sql("select count(*) from pg_policies where schemaname = 'public' and tablename = 'clients' and cmd = 'DELETE';"), "0");
  assert.equal(sql("select string_agg(confdeltype, '' order by conname) from pg_constraint where conname in ('reports_client_id_fkey', 'consolidated_reports_client_id_fkey');"), "rr");

  console.log("PASS: active/inactive eligibility, dependent configuration cascades, report-status blocks, consolidated-report blocks, public-snapshot retention, active-admin authorization, Data API DELETE denial, FK race protection, and Storage reference/outbox behavior.");
}

try {
  await main();
} finally {
  // The isolated stack is disposable. Remove only synthetic fixtures created by this run.
  for (const { client, path } of storage) {
    await client.storage.from("client-logos").remove([path]).catch(() => undefined);
  }
  if (createdClientIds.length > 0) {
    const clientIds = createdClientIds.map((id) => `'${id}'`).join(", ");
    sql(`delete from public.consolidated_reports where client_id in (${clientIds}); delete from public.reports where client_id in (${clientIds}); delete from public.clients where id in (${clientIds});`);
  }
  if (createdUserIds.length > 0) {
    const userIds = createdUserIds.map((id) => `'${id}'`).join(", ");
    sql(`delete from private.client_logo_cleanup_jobs where requested_by in (${userIds}); delete from public.user_access where user_id in (${userIds});`);
  }
  for (const userId of createdUserIds) {
    await localAdmin.auth.admin.deleteUser(userId).catch(() => undefined);
  }
}
