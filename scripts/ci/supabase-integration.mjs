import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";

const [, , statusFile, container, structuralFlag, mode, application] = process.argv;
const structural = structuralFlag === "true";
const output = JSON.parse(readFileSync(statusFile, "utf8"));
const status = output.env ?? output.result?.env ?? output;
const api = new URL(status.API_URL);
assert.ok(["127.0.0.1", "localhost"].includes(api.hostname));
assert.equal(api.protocol, "http:");
assert.equal(api.port, "54321");
assert.equal(api.href, `${api.origin}/`);
assert.match(container, /^supabase_db_novelo-ci-[a-z0-9]+$/);
const key = status.ANON_KEY ?? status.PUBLISHABLE_KEY;
const adminKey = status.SERVICE_ROLE_KEY ?? status.SECRET_KEY;
assert.ok(key && adminKey, "The local CLI must provide test keys");

function loopbackFetch(input, options) {
  const url = new URL(input instanceof Request ? input.url : input);
  assert.equal(url.origin, api.origin, "Supabase calls must stay on loopback");
  return fetch(input, { ...options, redirect: "error", signal: options?.signal ?? AbortSignal.timeout(15_000) });
}

const options = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  global: { fetch: loopbackFetch },
};
const anon = createClient(api.origin, key, options);
const admin = createClient(api.origin, adminKey, options);
const token = () => randomBytes(32).toString("base64url");

function ok(result, label) {
  assert.ok(!result.error, `${label} failed (${result.error?.code ?? result.error?.statusCode ?? "unknown"})`);
  return result.data;
}

function sql(statement) {
  return execFileSync("docker", ["exec", "-i", container, "psql", "-XqAt", "-U", "postgres", "-d", "postgres", "-v", "ON_ERROR_STOP=1"], {
    input: statement, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"],
  }).trim();
}

async function signIn(state) {
  const email = `${state}-${randomUUID()}@example.com`;
  const password = randomBytes(24).toString("hex");
  const { user } = ok(await admin.auth.admin.createUser({ email, password, email_confirm: true }), "Seed Auth user");
  assert.match(user.id, /^[0-9a-f-]{36}$/);
  if (state !== "unassigned") {
    sql(`insert into public.user_access (user_id, is_active) values ('${user.id}', ${state === "active"});`);
  }

  const cookies = new Map();
  const client = createServerClient(api.origin, key, {
    global: options.global,
    cookies: {
      getAll: () => [...cookies.values()],
      setAll(values) {
        for (const value of values) cookies.set(value.name, value);
      },
    },
  });
  const auth = ok(await client.auth.signInWithPassword({ email, password }), `Password sign-in for ${state}`);
  assert.equal(auth.user.id, user.id);
  const cookie = [...cookies.values()].filter(({ value }) => value)
    .map(({ name, value }) => `${name}=${encodeURIComponent(value)}`).join("; ");
  assert.ok(cookie.length > 0, "Auth produced a session cookie");
  return { client, cookie };
}

function details(id, name, slug, logo = null) {
  return {
    p_client_id: id, p_create: true, p_name: name, p_slug_base: slug,
    p_website: null, p_primary_color: null, p_is_active: true, p_platform_ids: [],
    p_new_logo_path: logo, p_remove_logo: false,
  };
}

async function smokeApplication(active, inactive, monthlyId, consolidatedId, monthlyToken, consolidatedToken) {
  const next = join(application, "node_modules", "next", "dist", "bin", "next");
  const env = {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: api.origin,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: "novelo-ci-smoke-only",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  execFileSync(process.execPath, [next, "build"], { cwd: application, env, stdio: "inherit" });
  const port = 3100;
  const origin = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, [next, "start", "--hostname", "127.0.0.1", "--port", String(port)], {
    cwd: application, env, stdio: "ignore",
  });
  const closed = once(server, "close");
  const request = (path, cookie) => fetch(`${origin}${path}`, {
    redirect: "manual", headers: cookie ? { Cookie: cookie } : {}, signal: AbortSignal.timeout(8_000),
  });

  try {
    let ready = false;
    for (let attempt = 0; attempt < 40 && !ready && server.exitCode === null; attempt += 1) {
      ready = await request("/login").then((response) => response.ok, () => false);
      if (!ready) await delay(250);
    }
    assert.ok(ready, "Next.js must start on loopback");
    const login = await request("/login");
    assert.match(await login.text(), /Bem-vindo/);
    const authLogin = await request("/login", active.cookie);
    assert.equal(new URL(authLogin.headers.get("location"), origin).pathname, "/dashboard");
    for (const cookie of [undefined, inactive.cookie]) {
      const denied = await request("/dashboard", cookie);
      assert.equal(new URL(denied.headers.get("location"), origin).pathname, "/login");
    }

    const routes = [
      ["/dashboard", /Panorama|relat.rio/i, active.cookie],
      ["/relatorios", /Relat.rios/i, active.cookie],
      [`/relatorios/${monthlyId}/visualizar`, /Pr.via do relat.rio/i, active.cookie],
      [`/relatorios/consolidados/${consolidatedId}/visualizar`, /Consolidado CI/i, active.cookie],
      [`/r/${monthlyToken}`, /Relat.rio mensal/i],
      [`/c/${consolidatedToken}`, /Consolidado CI/i],
      [`/imprimir/${monthlyId}?preview=1`, /Cliente CI/i, active.cookie],
      [`/r/${monthlyToken}/imprimir?preview=1`, /Cliente CI/i],
      [`/c/${consolidatedToken}/imprimir?preview=1`, /Consolidado CI/i],
    ];
    if (mode === "upgrade") {
      routes.push([`/c/${"D".repeat(43)}`, /Legado V1/], [`/c/${"E".repeat(43)}`, /Legado V2/]);
    }
    for (const [path, marker, cookie] of routes) {
      const response = await request(path, cookie);
      assert.equal(response.status, 200, `Expected success for route ${path.split("/")[1]}`);
      const body = await response.text();
      assert.doesNotMatch(body, /Este link não está disponível/);
      assert.match(body, marker);
    }
  } finally {
    if (server.exitCode === null) server.kill("SIGTERM");
    await Promise.race([closed, delay(5_000, null, { ref: false })]);
    if (server.exitCode === null && server.signalCode === null) server.kill("SIGKILL");
    await closed;
  }
}

async function run() {
  const active = await signIn("active");
  const inactive = await signIn("inactive");
  const unassigned = await signIn("unassigned");
  const staff = active.client;
  const clientId = randomUUID();
  const slug = `cliente-ci-${clientId}`;
  const logo = `${clientId}/logo-ci.png`;
  const unusedLogo = `${clientId}/logo-unused-ci.png`;
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j2XcAAAAASUVORK5CYII=", "base64");
  const bucket = staff.storage.from("client-logos");

  ok(await bucket.upload(logo, png, { contentType: "image/png" }), "Storage upload");
  ok(await bucket.upload(unusedLogo, png, { contentType: "image/png" }), "Storage disposable upload");
  assert.ok(ok(await bucket.download(logo), "Storage download").size > 0);
  ok(await bucket.remove([unusedLogo]), "Storage remove");
  assert.ok((await bucket.download(unusedLogo)).error, "Removed file cannot be downloaded");

  if (structural) {
    const otherId = randomUUID();
    const results = await Promise.all([
      staff.rpc("save_client_details", details(clientId, "Cliente CI", slug, logo)),
      staff.rpc("save_client_details", details(otherId, "Cliente CI secundário", slug)),
    ]);
    results.forEach((result) => ok(result, "Concurrent client save"));
    const rows = ok(await staff.from("clients").select("slug").in("id", [clientId, otherId]), "Read concurrent clients");
    assert.deepEqual(rows.map((row) => row.slug).sort(), [slug, `${slug}-2`]);
    assert.ok((await staff.rpc("save_client_details", {
      ...details(clientId, "Invalid edit", slug), p_create: false, p_platform_ids: [randomUUID()],
    })).error, "Invalid platform must reject the whole edit");
    const persisted = ok(await staff.from("clients").select("name, logo_url").eq("id", clientId).single(), "Read client after failed edit");
    assert.deepEqual(persisted, { name: "Cliente CI", logo_url: logo });
  } else {
    ok(await staff.from("clients").insert({ id: clientId, name: "Cliente CI", slug, logo_url: logo }), "Baseline client insert");
  }

  const anonymousList = await anon.from("clients").select("id").eq("id", clientId);
  assert.ok(anonymousList.error || anonymousList.data.length === 0);
  for (const identity of [inactive, unassigned]) {
    const result = await identity.client.from("clients").select("id").eq("id", clientId);
    assert.deepEqual(ok(result, "RLS-protected client lookup"), []);
    assert.ok((await identity.client.rpc("create_monthly_report", { p_client_id: clientId, p_period_start: "2025-01-01" })).error);
  }

  const ids = [];
  for (const period of ["2025-01-01", "2025-02-01"]) {
    const id = ok(await staff.rpc("create_monthly_report", { p_client_id: clientId, p_period_start: period }), "Create monthly report");
    ok(await staff.from("reports").update({ status: "complete" }).eq("id", id), "Complete monthly report");
    ids.push(id);
  }
  if (structural) {
    // The snapshot alone must keep the object alive after removing the live reference.
    ok(await staff.rpc("save_client_details", {
      ...details(clientId, "Cliente CI", slug), p_create: false, p_remove_logo: true,
    }), "Clear live logo");
    await bucket.remove([logo]);
    assert.ok(ok(await bucket.download(logo), "Storage must retain a snapshot logo").size > 0);
  }

  const [monthlyId, secondId] = ids;
  const publishMonthly = async (id) => ok(await staff.rpc("publish_report", { p_report_id: id, p_token: token() }), "Publish monthly").token;
  let monthlyToken = await publishMonthly(monthlyId);
  const secondToken = await publishMonthly(secondId);
  assert.equal(ok(await anon.rpc("get_public_report_payload", { p_token: monthlyToken }), "Read monthly payload").report.status, "published");
  assert.ok((await inactive.client.rpc("unpublish_report", { p_report_id: monthlyId })).error);
  const firstToken = monthlyToken;
  monthlyToken = ok(await staff.rpc("regenerate_report_public_link", { p_report_id: monthlyId, p_token: token() }), "Rotate monthly").token;
  assert.ok(monthlyToken !== firstToken, "Rotation must replace the token");
  assert.equal(ok(await anon.rpc("get_public_report_payload", { p_token: firstToken }), "Read superseded token"), null);
  ok(await staff.rpc("unpublish_report", { p_report_id: monthlyId }), "Unpublish monthly");
  assert.equal(ok(await anon.rpc("get_public_report_payload", { p_token: monthlyToken }), "Read revoked token"), null);
  monthlyToken = await publishMonthly(monthlyId);
  assert.equal(ok(await anon.rpc("get_public_report_payload", { p_token: monthlyToken }), "Read republished token").report.status, "published");

  const consolidatedId = ok(await staff.rpc("create_consolidated_report_draft", {
    p_client_id: clientId, p_title: "Consolidado CI", p_report_ids: [monthlyId, secondId],
  }), "Create consolidated draft");
  const publishConsolidated = async () => ok(await staff.rpc("publish_consolidated_report", {
    p_consolidated_report_id: consolidatedId, p_token: token(),
  }), "Publish consolidated").token;
  let consolidatedToken = await publishConsolidated();
  const readConsolidated = async (value) => ok(await anon.rpc("get_public_consolidated_report_payload", { p_token: value }), "Read public consolidated");
  const snapshot = await readConsolidated(consolidatedToken);
  assert.equal(snapshot.version, 2);
  if (structural) {
    assert.ok((await staff.from("consolidated_reports").update({ published_payload: snapshot }).eq("id", consolidatedId)).error);
    assert.ok((await staff.from("report_public_links").update({ is_active: false }).eq("report_id", monthlyId)).error);
  }
  ok(await staff.rpc("unpublish_consolidated_report", { p_consolidated_report_id: consolidatedId }), "Unpublish consolidated");
  assert.equal(await readConsolidated(consolidatedToken), null);
  consolidatedToken = await publishConsolidated();
  assert.equal((await readConsolidated(consolidatedToken)).title, "Consolidado CI");
  for (const [table, column, id] of [
    ["reports", "id", monthlyId],
    ["consolidated_reports", "id", consolidatedId],
    ["report_public_links", "report_id", monthlyId],
    ["consolidated_report_public_links", "consolidated_report_id", consolidatedId],
  ]) {
    const result = await anon.from(table).select("id").eq(column, id);
    assert.ok(result.error || result.data.length === 0, `Anonymous Data API must not expose ${table}`);
  }
  assert.match(secondId, /^[0-9a-f-]{36}$/);
  sql(`update public.report_public_links set expires_at = now() - interval '1 second' where report_id = '${secondId}';`);
  assert.equal(ok(await anon.rpc("get_public_report_payload", { p_token: secondToken }), "Read expired token"), null);

  if (mode === "upgrade") {
    assert.equal((await readConsolidated("D".repeat(43))).version, 1);
    assert.equal((await readConsolidated("E".repeat(43))).version, 2);
    const legacyClient = randomUUID();
    const legacySlug = `rollback-ci-${legacyClient}`;
    ok(await staff.from("clients").insert({ id: legacyClient, name: "Rollback CI", slug: legacySlug }), "Legacy client insert on upgraded schema");
    const [platform] = ok(await staff.from("platforms").select("id").eq("is_active", true).limit(1), "Read platform catalog");
    ok(await staff.from("client_platforms").upsert({ client_id: legacyClient, platform_id: platform.id, is_active: true }, {
      onConflict: "client_id,platform_id",
    }), "Legacy platform write on upgraded schema");
    const updated = ok(await staff.from("clients").update({ name: "Rollback CI editado" }).eq("id", legacyClient).select("name").single(), "Legacy client update on upgraded schema");
    assert.equal(updated.name, "Rollback CI editado");
  }
  console.log("Live Auth, Data API, Storage and publication assertions passed.");
  await smokeApplication(active, inactive, monthlyId, consolidatedId, monthlyToken, consolidatedToken);
  console.log(`Next.js smoke passed (${mode === "upgrade" ? "rollback candidate against upgraded schema" : "current branch"}).`);
}

await run();
