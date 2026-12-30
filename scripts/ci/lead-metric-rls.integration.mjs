import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

const [, , statusPath, databaseContainer] = process.argv;
assert.ok(statusPath && databaseContainer, "Pass a local Supabase status JSON path and DB container.");

const statusOutput = JSON.parse(readFileSync(statusPath, "utf8").replace(/^\uFEFF/, ""));
const local = statusOutput.env ?? statusOutput.result?.env ?? statusOutput;
const apiUrl = new URL(local.API_URL);
const dbUrl = new URL(local.DB_URL);
assert.equal(apiUrl.hostname, "127.0.0.1", "Supabase API must use the exact authorized IPv4 loopback host.");
assert.equal(dbUrl.hostname, "127.0.0.1", "Supabase database must use the exact authorized IPv4 loopback host.");

const isLocalDisposable = apiUrl.port === "55321" && dbUrl.port === "55322"
  && databaseContainer === "supabase_db_novelo-client-delete-ci";
const isGithubDisposable = process.env.GITHUB_ACTIONS === "true"
  && Boolean(process.env.GITHUB_RUN_ID)
  && apiUrl.port === "54321"
  && dbUrl.port === "54322"
  && /^supabase_db_novelo-ci-[a-z0-9]+$/.test(databaseContainer);
assert.ok(isLocalDisposable || isGithubDisposable,
  "Refusing non-disposable target: local tests require 55321/55322; GitHub CI requires its isolated novelo-ci stack.");
assert.equal(apiUrl.protocol, "http:");
assert.equal(dbUrl.protocol, "postgresql:");

const publishableKey = local.ANON_KEY ?? local.PUBLISHABLE_KEY;
const serviceKey = local.SERVICE_ROLE_KEY ?? local.SECRET_KEY;
assert.ok(publishableKey && serviceKey, "Local synthetic Supabase keys are required.");

function loopbackFetch(input, options) {
  const requestUrl = new URL(input instanceof Request ? input.url : input);
  assert.equal(requestUrl.origin, apiUrl.origin, "All API calls must remain on the validated loopback origin.");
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
const root = createClient(apiUrl.origin, serviceKey, clientOptions);
const anonymous = createClient(apiUrl.origin, publishableKey, clientOptions);
const users = [];
const clients = [];
const reports = [];
const TURNSTILE_TEST_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
const captchaMode = process.env.NOVELO_CI_CAPTCHA_MODE ?? "always-pass";
let platformChoices;
let platformChoiceIndex = 0;

function ok(result, label) {
  assert.ok(!result.error, `${label} failed (${result.error?.code ?? result.error?.statusCode ?? "unknown"}).`);
  return result.data;
}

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

async function identity(role, active = true, verifyCaptcha = false) {
  const email = `lead-metric-rls-${randomUUID()}@example.test`;
  const password = randomBytes(24).toString("hex");
  const created = ok(await root.auth.admin.createUser({ email, password, email_confirm: true }), "Create synthetic Auth identity");
  users.push(created.user.id);
  if (role !== "unassigned") {
    sql(`insert into public.user_access (user_id, role, is_active) values ('${created.user.id}', '${role}', ${active});`);
  }
  const client = createClient(apiUrl.origin, publishableKey, clientOptions);
  if (verifyCaptcha) {
    const missingToken = await client.auth.signInWithPassword({ email, password });
    assert.ok(missingToken.error, "Auth must reject password sign-in without a captcha token.");

    const arbitraryToken = await client.auth.signInWithPassword({
      email,
      password,
      options: { captchaToken: "not-a-turnstile-token" },
    });

    if (captchaMode === "always-fail") {
      assert.ok(arbitraryToken.error, "The official always-fail test secret must reject an arbitrary Turnstile token.");
      const dummyToken = await client.auth.signInWithPassword({
        email,
        password,
        options: { captchaToken: TURNSTILE_TEST_TOKEN },
      });
      assert.ok(dummyToken.error, "The official always-fail test secret must reject the dummy Turnstile token.");
      console.log("PASS: Auth rejects missing, arbitrary and dummy tokens with the official always-fail test secret");
      return { role, client, userId: created.user.id };
    }

    assert.equal(captchaMode, "always-pass", "Unknown synthetic CAPTCHA test mode.");
    const arbitrarySignedIn = ok(arbitraryToken, "Sign in with the arbitrary token under the official always-pass test secret");
    assert.equal(arbitrarySignedIn.user.id, created.user.id);
    ok(await client.auth.signOut(), "Sign out after the arbitrary-token test");
  }
  const signedIn = ok(await client.auth.signInWithPassword({
    email,
    password,
    options: { captchaToken: TURNSTILE_TEST_TOKEN },
  }), `Sign in synthetic ${role}`);
  assert.equal(signedIn.user.id, created.user.id, "Captcha-protected sign-in must return the synthetic identity.");
  if (verifyCaptcha) console.log("PASS: Auth rejects a missing token and accepts arbitrary/dummy tokens only under the official always-pass test secret");
  return { role, client, userId: created.user.id };
}

async function fixture(label, setupAdmin) {
  const clientId = randomUUID();
  const slug = `lead-metric-${clientId}`;
  ok(await setupAdmin.client.from("clients").insert({
    id: clientId,
    name: `Synthetic lead metric ${label}`,
    slug,
    is_active: true,
  }), "Create synthetic client");
  clients.push(clientId);

  const clientSourceId = randomUUID();
  ok(await setupAdmin.client.from("client_lead_sources").insert({
    id: clientSourceId,
    client_id: clientId,
    name: `Synthetic source ${label}`,
    slug: `source-${clientSourceId}`,
    is_active: true,
  }), "Create synthetic client lead source");

  const configuredMetricId = randomUUID();
  ok(await setupAdmin.client.from("client_lead_source_metrics").insert({
    id: configuredMetricId,
    client_lead_source_id: clientSourceId,
    name: `Configured leads ${label}`,
    slug: `configured-${configuredMetricId}`,
    is_active: true,
  }), "Create synthetic configured lead metric");

  if (!platformChoices) {
    platformChoices = ok(await setupAdmin.client.from("platforms")
      .select("id, name, category")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .limit(8), "Read active synthetic platforms");
    assert.ok(platformChoices.length >= 3, "Synthetic catalog needs three active platforms for ownership and race fixtures.");
  }
  const platform = platformChoices[platformChoiceIndex % platformChoices.length];
  platformChoiceIndex += 1;
  const clientPlatformId = randomUUID();
  ok(await setupAdmin.client.from("client_platforms").insert({
    id: clientPlatformId,
    client_id: clientId,
    platform_id: platform.id,
    is_active: true,
  }), "Create synthetic client platform");
  const configuredPlatformMetricId = randomUUID();
  ok(await setupAdmin.client.from("client_metrics").insert({
    id: configuredPlatformMetricId,
    client_platform_id: clientPlatformId,
    name: `Configured platform metric ${label}`,
    slug: `platform-metric-${configuredPlatformMetricId}`,
    value_type: "integer",
    performance_direction: "higher_is_better",
    comparison_mode: "percentage",
    decimal_places: 0,
    is_active: true,
  }), "Create synthetic platform metric");

  const reportId = ok(await setupAdmin.client.rpc("create_monthly_report", {
    p_client_id: clientId,
    p_period_start: "2048-01-01",
  }), "Create synthetic monthly report");
  reports.push(reportId);
  const reportSource = ok(await setupAdmin.client.from("report_lead_sources")
    .select("id, client_lead_source_id")
    .eq("report_id", reportId)
    .eq("client_lead_source_id", clientSourceId)
    .single(), "Read synthetic report lead source");
  const reportPlatform = ok(await setupAdmin.client.from("report_platforms")
    .select("id, client_platform_id, platform_id")
    .eq("report_id", reportId)
    .eq("client_platform_id", clientPlatformId)
    .single(), "Read synthetic report platform");
  const reportMetric = ok(await setupAdmin.client.from("report_lead_source_metrics")
    .select("id, client_lead_source_metric_id, name, slug, value")
    .eq("report_lead_source_id", reportSource.id)
    .eq("client_lead_source_metric_id", configuredMetricId)
    .single(), "Read synthetic report lead metric");
  const reportPlatformMetric = ok(await setupAdmin.client.from("report_metrics")
    .select("id, client_metric_id, name, value")
    .eq("report_platform_id", reportPlatform.id)
    .eq("client_metric_id", configuredPlatformMetricId)
    .single(), "Read synthetic report platform metric");

  return {
    clientId,
    clientSourceId,
    configuredMetricId,
    reportId,
    reportSourceId: reportSource.id,
    reportMetricId: reportMetric.id,
    platformId: platform.id,
    platformCategory: platform.category,
    clientPlatformId,
    configuredPlatformMetricId,
    reportPlatformId: reportPlatform.id,
    reportPlatformMetricId: reportPlatformMetric.id,
  };
}

function configMetricRow(target, suffix = randomUUID()) {
  const id = randomUUID();
  return {
    id,
    client_lead_source_id: target.clientSourceId,
    name: `Inserted config metric ${suffix}`,
    slug: `inserted-${suffix}`,
    is_active: true,
  };
}

function reportMetricRow(target, suffix = randomUUID()) {
  const id = randomUUID();
  return {
    id,
    report_lead_source_id: target.reportSourceId,
    client_lead_source_metric_id: target.configuredMetricId,
    name: `Inserted report metric ${suffix}`,
    slug: `inserted-${suffix}`,
    value: 17,
  };
}

async function assertLegacyPostgrestEmbeds(admin, target) {
  const result = await admin.client.from("reports")
    .select("*, report_platforms(*, report_metrics(*)), report_lead_sources(*, report_lead_source_metrics(*))")
    .eq("id", target.reportId)
    .single();
  const report = ok(result, "Verify legacy PostgREST report embeds remain unambiguous");
  assert.equal(report.report_platforms.length, 1);
  assert.equal(report.report_lead_sources.length, 1);
  assert.equal(report.report_platforms[0].report_metrics.length > 0, true);
  assert.equal(report.report_lead_sources[0].report_lead_source_metrics.length > 0, true);
  console.log("PASS: legacy nested report embeds remain compatible after ownership hardening");
}

async function assertVisible(client, table, id, expected) {
  const result = await client.from(table).select("id").eq("id", id);
  if (expected) assert.equal(ok(result, `SELECT ${table}`).length, 1, `${table} row should be visible to active app users.`);
  else assert.ok(result.error || result.data.length === 0, `${table} must not be visible to denied identities.`);
}

async function assertCrudForActive(identityValue, target) {
  for (const [table, id] of [
    ["client_lead_source_metrics", target.configuredMetricId],
    ["report_lead_source_metrics", target.reportMetricId],
  ]) await assertVisible(identityValue.client, table, id, true);

  const configInserted = ok(await identityValue.client.from("client_lead_source_metrics")
    .insert(configMetricRow(target))
    .select("id")
    .single(), `${identityValue.role} INSERT client metric`);
  const configUpdated = ok(await identityValue.client.from("client_lead_source_metrics")
    .update({ name: `Updated config ${identityValue.role}` })
    .eq("id", configInserted.id)
    .select("id, name")
    .single(), `${identityValue.role} UPDATE client metric`);
  assert.equal(configUpdated.name, `Updated config ${identityValue.role}`);
  ok(await identityValue.client.from("client_lead_source_metrics")
    .delete()
    .eq("id", configInserted.id), `${identityValue.role} DELETE client metric`);
  assert.equal(ok(await identityValue.client.from("client_lead_source_metrics").select("id").eq("id", configInserted.id), "Verify client metric delete").length, 0);

  const reportInserted = ok(await identityValue.client.from("report_lead_source_metrics")
    .insert(reportMetricRow(target))
    .select("id")
    .single(), `${identityValue.role} INSERT report metric`);
  const reportUpdated = ok(await identityValue.client.from("report_lead_source_metrics")
    .update({ name: `Updated report ${identityValue.role}`, value: 18 })
    .eq("id", reportInserted.id)
    .select("id, name, value")
    .single(), `${identityValue.role} UPDATE report metric`);
  assert.deepEqual({ name: reportUpdated.name, value: reportUpdated.value }, {
    name: `Updated report ${identityValue.role}`, value: 18,
  });
  ok(await identityValue.client.from("report_lead_source_metrics")
    .delete()
    .eq("id", reportInserted.id), `${identityValue.role} DELETE report metric`);
  assert.equal(ok(await identityValue.client.from("report_lead_source_metrics").select("id").eq("id", reportInserted.id), "Verify report metric delete").length, 0);
}

async function assertCrudDenied(identityValue, target, label, verificationAdmin) {
  for (const [table, id] of [
    ["client_lead_source_metrics", target.configuredMetricId],
    ["report_lead_source_metrics", target.reportMetricId],
  ]) {
    await assertVisible(identityValue.client, table, id, false);
    const row = table === "client_lead_source_metrics" ? configMetricRow(target) : reportMetricRow(target);
    const insert = await identityValue.client.from(table).insert(row).select("id");
    assert.ok(insert.error, `${label} INSERT into ${table} must be denied by authorization/access controls.`);
    const deniedInsert = ok(await verificationAdmin.client.from(table)
      .select("id")
      .eq("id", row.id)
      .maybeSingle(), `Verify denied ${table} INSERT`);
    assert.equal(deniedInsert, null, `${label} must not create the denied ${table} row.`);

    const originalColumns = table === "client_lead_source_metrics"
      ? "id, name, slug, is_active"
      : "id, name, slug, value";
    const original = ok(await verificationAdmin.client.from(table)
      .select(originalColumns)
      .eq("id", id)
      .single(), `Read original ${table} fixture`);

    const update = await identityValue.client.from(table)
      .update({ name: `Unauthorized update ${label}` })
      .eq("id", id)
      .select("id");
    assert.ok(update.error || update.data.length === 0, `${label} UPDATE must not affect ${table}.`);
    const afterUpdate = ok(await verificationAdmin.client.from(table)
      .select(originalColumns)
      .eq("id", id)
      .single(), `Verify denied ${table} UPDATE`);
    assert.deepEqual(afterUpdate, original, `${label} UPDATE must preserve the original ${table} values.`);

    const remove = await identityValue.client.from(table).delete().eq("id", id).select("id");
    assert.ok(remove.error || remove.data.length === 0, `${label} DELETE must not affect ${table}.`);
    const afterDelete = ok(await verificationAdmin.client.from(table)
      .select(originalColumns)
      .eq("id", id)
      .single(), `Verify denied ${table} DELETE`);
    assert.deepEqual(afterDelete, original, `${label} DELETE must preserve the original ${table} values.`);
  }
}

async function assertCrossClientProtection(admin, first, second) {
  assert.equal(sql("select has_table_privilege('authenticated', 'public.report_platforms', 'UPDATE');"), "f",
    "The authenticated role must not receive direct UPDATE on report_platforms.");

  const badPlatform = await admin.client.from("report_platforms").insert({
    id: randomUUID(),
    report_id: first.reportId,
    client_platform_id: second.clientPlatformId,
    platform_id: first.platformId,
    platform_name: "Cross-client platform must fail",
    platform_slug: `cross-platform-${randomUUID()}`,
    category: first.platformCategory,
  }).select("id");
  assert.ok(badPlatform.error, "A report must not reference a platform configured for another client.");

  const badSourceId = randomUUID();
  const badSource = await admin.client.from("report_lead_sources").insert({
    id: badSourceId,
    report_id: first.reportId,
    client_lead_source_id: second.clientSourceId,
    name: "Cross-client source must fail",
    slug: `cross-source-${randomUUID()}`,
  }).select("id");
  assert.ok(badSource.error, "A report must not reference a lead source configured for another client.");

  const badMetric = await admin.client.from("report_lead_source_metrics").insert({
    id: randomUUID(),
    report_lead_source_id: first.reportSourceId,
    client_lead_source_metric_id: second.configuredMetricId,
    name: "Cross-client metric must fail",
    slug: `cross-metric-${randomUUID()}`,
    value: 21,
  }).select("id");
  assert.ok(badMetric.error, "A report lead source must not reference a configured metric from another client.");

  const badPlatformMetric = await admin.client.from("report_metrics").insert({
    id: randomUUID(),
    report_platform_id: first.reportPlatformId,
    client_metric_id: second.configuredPlatformMetricId,
    name: "Cross-client platform metric must fail",
    slug: `cross-platform-metric-${randomUUID()}`,
    value_type: "integer",
    performance_direction: "higher_is_better",
    comparison_mode: "percentage",
    decimal_places: 0,
    value: 13,
  }).select("id");
  assert.ok(badPlatformMetric.error, "A report platform must not reference a configured metric from another client.");

  const badPlatformUpdate = await admin.client.from("report_platforms")
    .update({ client_platform_id: second.clientPlatformId })
    .eq("id", first.reportPlatformId)
    .select("id");
  assert.ok(badPlatformUpdate.error, "Direct report_platforms UPDATE must be denied by the minimum privilege grants.");

  const badSourceUpdate = await admin.client.from("report_lead_sources")
    .update({ client_lead_source_id: second.clientSourceId })
    .eq("id", first.reportSourceId)
    .select("id");
  assert.ok(badSourceUpdate.error, "Updating a report source to another client must be rejected.");

  const badMetricUpdate = await admin.client.from("report_lead_source_metrics")
    .update({ client_lead_source_metric_id: second.configuredMetricId })
    .eq("id", first.reportMetricId)
    .select("id");
  assert.ok(badMetricUpdate.error, "Updating a report metric to another client must be rejected.");
  const badPlatformMetricUpdate = await admin.client.from("report_metrics")
    .update({ client_metric_id: second.configuredPlatformMetricId })
    .eq("id", first.reportPlatformMetricId)
    .select("id");
  assert.ok(badPlatformMetricUpdate.error, "Updating a report platform metric to another client must be rejected.");

  const badClientPlatformReparent = await admin.client.from("client_platforms")
    .update({ client_id: second.clientId })
    .eq("id", first.clientPlatformId)
    .select("id");
  assert.ok(badClientPlatformReparent.error, "Reparenting a client platform referenced by report snapshots must be rejected.");
  const badClientMetricReparent = await admin.client.from("client_metrics")
    .update({ client_platform_id: second.clientPlatformId })
    .eq("id", first.configuredPlatformMetricId)
    .select("id");
  assert.ok(badClientMetricReparent.error, "Reparenting a platform metric referenced by report snapshots must be rejected.");
  const badLeadSourceReparent = await admin.client.from("client_lead_sources")
    .update({ client_id: second.clientId })
    .eq("id", first.clientSourceId)
    .select("id");
  assert.ok(badLeadSourceReparent.error, "Reparenting a lead source referenced by report snapshots must be rejected.");
  const badLeadMetricReparent = await admin.client.from("client_lead_source_metrics")
    .update({ client_lead_source_id: second.clientSourceId })
    .eq("id", first.configuredMetricId)
    .select("id");
  assert.ok(badLeadMetricReparent.error, "Reparenting a lead metric referenced by report snapshots must be rejected.");
  console.log("PASS: ownership checks rejected invalid cross-client references; UPDATE trigger paths were exercised only on tables granting authenticated UPDATE.");
  console.log("PASS: report_platforms UPDATE was blocked because authenticated has no UPDATE grant.");
}

async function assertOwnershipRace(admin, first, second) {
  const raceSourceId = randomUUID();
  ok(await admin.client.from("client_lead_sources").insert({
    id: raceSourceId,
    client_id: first.clientId,
    name: "Synthetic ownership race source",
    slug: `race-source-${randomUUID()}`,
    is_active: true,
  }), "Create unreferenced source for ownership race");
  const raceReportSourceId = randomUUID();
  const raceSlug = `race-report-source-${randomUUID()}`;

  const [move, reference] = await Promise.all([
    admin.client.from("client_lead_sources")
      .update({ client_id: second.clientId })
      .eq("id", raceSourceId)
      .select("id, client_id"),
    admin.client.from("report_lead_sources")
      .insert({
        id: raceReportSourceId,
        report_id: first.reportId,
        client_lead_source_id: raceSourceId,
        name: "Synthetic ownership race report source",
        slug: raceSlug,
      })
      .select("id, client_id, client_lead_source_id"),
  ]);

  const owner = ok(await admin.client.from("client_lead_sources")
    .select("client_id")
    .eq("id", raceSourceId)
    .single(), "Read owner after concurrent source update");
  const linkResult = await admin.client.from("report_lead_sources")
    .select("id, client_id, client_lead_source_id")
    .eq("id", raceReportSourceId)
    .maybeSingle();
  const link = ok(linkResult, "Read report reference after concurrent source update");

  if (owner.client_id === first.clientId) {
    if (link) {
      assert.equal(link.client_id, first.clientId);
      assert.equal(link.client_lead_source_id, raceSourceId);
    } else {
      // If both concurrent requests were rolled back, prove a valid retry can
      // still create the relationship after the competing write has ended.
      const retried = ok(await admin.client.from("report_lead_sources")
        .insert({
          id: raceReportSourceId,
          report_id: first.reportId,
          client_lead_source_id: raceSourceId,
          name: "Synthetic ownership race report source",
          slug: raceSlug,
        })
        .select("id, client_id, client_lead_source_id")
        .single(), "Retry valid report source reference after concurrent conflict");
      assert.equal(retried.client_id, first.clientId);
      assert.equal(retried.client_lead_source_id, raceSourceId);
    }
  } else {
    assert.equal(owner.client_id, second.clientId, "Ownership can move only if the incompatible report reference did not commit.");
    assert.equal(link, null, "A reference to the former owner must not survive a successful ownership move.");
  }

  assert.equal(sql(
    `select count(*) from public.report_lead_sources as report_sources ` +
    `join public.reports as reports on reports.id=report_sources.report_id ` +
    `join public.client_lead_sources as sources on sources.id=report_sources.client_lead_source_id ` +
    `where report_sources.id='${raceReportSourceId}' and sources.client_id is distinct from reports.client_id;`,
  ), "0", "The concurrent operations must not create a cross-client relationship.");
  console.log(`PASS: concurrent owner move/reference race left valid state (move_error=${Boolean(move.error)}, reference_error=${Boolean(reference.error)})`);
}

async function assertNullAndSetNull(admin, target) {
  const standalone = randomUUID();
  const unlinked = ok(await admin.client.from("report_lead_source_metrics").insert({
    id: standalone,
    report_lead_source_id: target.reportSourceId,
    client_lead_source_metric_id: null,
    name: "Unlinked report snapshot metric",
    slug: `unlinked-${randomUUID()}`,
    value: 0,
  }).select("id, client_lead_source_metric_id, value").single(), "Insert report snapshot without configuration reference");
  assert.equal(unlinked.client_lead_source_metric_id, null, "Null historical configuration references remain valid.");
  assert.equal(unlinked.value, 0, "An explicit zero remains distinct and intact.");

  const removableConfig = configMetricRow(target);
  ok(await admin.client.from("client_lead_source_metrics").insert(removableConfig), "Create config metric for SET NULL test");
  const linkedSnapshot = ok(await admin.client.from("report_lead_source_metrics").insert({
    id: randomUUID(),
    report_lead_source_id: target.reportSourceId,
    client_lead_source_metric_id: removableConfig.id,
    name: "Preserved snapshot metric",
    slug: `snapshot-${randomUUID()}`,
    value: 42,
  }).select("id").single(), "Insert report snapshot tied to configuration");
  ok(await admin.client.from("client_lead_source_metrics").delete().eq("id", removableConfig.id), "Delete synthetic configuration metric");
  const preserved = ok(await admin.client.from("report_lead_source_metrics")
    .select("client_lead_source_metric_id, name, value")
    .eq("id", linkedSnapshot.id)
    .single(), "Read snapshot after configuration deletion");
  assert.equal(preserved.client_lead_source_metric_id, null, "Deleting a configured metric must SET NULL, not remove the report snapshot.");
  assert.deepEqual({ name: preserved.name, value: preserved.value }, { name: "Preserved snapshot metric", value: 42 });

  const updatedPlatformMetric = ok(await admin.client.from("report_metrics")
    .update({ value: 14 })
    .eq("id", target.reportPlatformMetricId)
    .select("id"), "Set a synthetic report platform metric value");
  assert.equal(updatedPlatformMetric.length, 1);
  ok(await admin.client.from("client_metrics")
    .delete()
    .eq("id", target.configuredPlatformMetricId), "Delete synthetic platform metric configuration");
  const platformSnapshot = ok(await admin.client.from("report_metrics")
    .select("client_metric_id, name, value")
    .eq("id", target.reportPlatformMetricId)
    .single(), "Read report metric after configured metric deletion");
  assert.equal(platformSnapshot.client_metric_id, null);
  assert.deepEqual({ name: platformSnapshot.name, value: platformSnapshot.value }, {
    name: "Configured platform metric unassigned",
    value: 14,
  });

  const platformCascadeConfigId = randomUUID();
  ok(await admin.client.from("client_metrics").insert({
    id: platformCascadeConfigId,
    client_platform_id: target.clientPlatformId,
    name: "Platform deletion snapshot metric",
    slug: `platform-delete-${randomUUID()}`,
    value_type: "integer",
    performance_direction: "higher_is_better",
    comparison_mode: "percentage",
    decimal_places: 0,
    is_active: true,
  }), "Create config metric for platform SET NULL test");
  const platformCascadeSnapshot = ok(await admin.client.from("report_metrics").insert({
    id: randomUUID(),
    report_platform_id: target.reportPlatformId,
    client_metric_id: platformCascadeConfigId,
    name: "Platform deletion report snapshot",
    slug: `platform-snapshot-${randomUUID()}`,
    value_type: "integer",
    performance_direction: "higher_is_better",
    comparison_mode: "percentage",
    decimal_places: 0,
    value: 0,
  }).select("id").single(), "Create report metric before platform deletion");
  ok(await admin.client.from("client_platforms").delete().eq("id", target.clientPlatformId), "Delete synthetic client platform configuration");
  const [platformAfter, platformMetricAfter] = await Promise.all([
    admin.client.from("report_platforms").select("client_platform_id, platform_name").eq("id", target.reportPlatformId).single(),
    admin.client.from("report_metrics").select("client_platform_id, client_metric_id, name, value").eq("id", platformCascadeSnapshot.id).single(),
  ]);
  const preservedPlatform = ok(platformAfter, "Preserved report platform after configuration deletion");
  const preservedPlatformMetric = ok(platformMetricAfter, "Preserved report metric after platform deletion");
  assert.equal(preservedPlatform.client_platform_id, null);
  assert.equal(preservedPlatform.platform_name.length > 0, true);
  assert.equal(preservedPlatformMetric.client_platform_id, null);
  assert.equal(preservedPlatformMetric.client_metric_id, null);
  assert.deepEqual({ name: preservedPlatformMetric.name, value: preservedPlatformMetric.value }, {
    name: "Platform deletion report snapshot",
    value: 0,
  });

  const sourceMetricId = randomUUID();
  ok(await admin.client.from("client_lead_source_metrics").insert({
    id: sourceMetricId,
    client_lead_source_id: target.clientSourceId,
    name: "Source deletion preservation metric",
    slug: `source-delete-${randomUUID()}`,
  }), "Create metric for source SET NULL test");
  const sourceSnapshot = ok(await admin.client.from("report_lead_source_metrics").insert({
    id: randomUUID(),
    report_lead_source_id: target.reportSourceId,
    client_lead_source_metric_id: sourceMetricId,
    name: "Source deletion snapshot",
    slug: `source-snapshot-${randomUUID()}`,
    value: 0,
  }).select("id").single(), "Create report metric before source deletion");
  ok(await admin.client.from("client_lead_sources").delete().eq("id", target.clientSourceId), "Delete synthetic lead source configuration");
  const [sourceAfter, metricAfter] = await Promise.all([
    admin.client.from("report_lead_sources").select("client_lead_source_id").eq("id", target.reportSourceId).single(),
    admin.client.from("report_lead_source_metrics").select("client_lead_source_id, client_lead_source_metric_id, name, value").eq("id", sourceSnapshot.id).single(),
  ]);
  assert.equal(ok(sourceAfter, "Preserved report source after configuration deletion").client_lead_source_id, null);
  const preservedMetric = ok(metricAfter, "Preserved report metric after source deletion");
  assert.equal(preservedMetric.client_lead_source_id, null);
  assert.equal(preservedMetric.client_lead_source_metric_id, null);
  assert.deepEqual({ name: preservedMetric.name, value: preservedMetric.value }, { name: "Source deletion snapshot", value: 0 });
  console.log("PASS: deleting synthetic client platform/metric and lead source/metric configurations preserves copied snapshot values and explicit zeroes");
}

async function cleanup() {
  const uuidList = (values) => values.length ? values.map((id) => `'${id}'::uuid`).join(",") : "null::uuid";
  if (reports.length || clients.length) {
    sql(
      `delete from private.report_publication_history where record_id in (${uuidList(reports)});` +
      `delete from public.reports where id in (${uuidList(reports)});` +
      `delete from public.clients where id in (${uuidList(clients)});`,
    );
  }
  for (const userId of users) {
    sql(`delete from public.user_access where user_id = '${userId}';`);
    await root.auth.admin.deleteUser(userId).catch(() => undefined);
  }
}

async function main() {
  const migrationCount = sql("select count(*) from supabase_migrations.schema_migrations;");
  const expectedMigrationCount = readdirSync("supabase/migrations").filter((name) => /^\d+_.+\.sql$/.test(name)).length;
  assert.equal(migrationCount, String(expectedMigrationCount), "Disposable CI database must have all current migrations.");
  assert.equal(sql("select count(*) from pg_policies where schemaname='public' and tablename in ('client_lead_source_metrics','report_lead_source_metrics') and (coalesce(qual,'')='true' or coalesce(with_check,'')='true');"), "0",
    "Lead metric policies must not retain unconditional USING/WITH CHECK clauses.");

  if (captchaMode === "always-fail") {
    await identity("admin", true, true);
    return;
  }

  assert.equal(captchaMode, "always-pass", "Unknown synthetic CAPTCHA test mode.");
  const admin = await identity("admin", true, true);
  const member = await identity("member");
  const inactive = await identity("member", false);
  const unassigned = await identity("unassigned");
  const targets = new Map();
  for (const actor of [admin, member, inactive, unassigned]) {
    targets.set(actor.role === "unassigned" ? "unassigned" : actor.userId, await fixture(actor.role, admin));
  }

  await assertLegacyPostgrestEmbeds(admin, targets.get(admin.userId));

  await assertCrudForActive(admin, targets.get(admin.userId));
  await assertCrudForActive(member, targets.get(member.userId));
  console.log("PASS: active admin and member have expected Data API CRUD on both lead metric tables");

  await assertCrudDenied(inactive, targets.get(inactive.userId), "inactive app user", admin);
  await assertCrudDenied(unassigned, targets.get("unassigned"), "authenticated user without app access", admin);
  await assertCrudDenied({ role: "anonymous", client: anonymous }, targets.get("unassigned"), "anonymous user", admin);
  console.log("PASS: inactive, unassigned, and anonymous identities cannot read or mutate lead metrics");

  await assertCrossClientProtection(admin, targets.get(admin.userId), targets.get(member.userId));
  await assertOwnershipRace(admin, targets.get(admin.userId), targets.get(member.userId));
  await assertNullAndSetNull(admin, targets.get("unassigned"));

  console.log("PASS: lead-metric RLS and same-client ownership integration suite");
}

try {
  await main();
} finally {
  await cleanup();
}
