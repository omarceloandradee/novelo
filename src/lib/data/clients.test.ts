import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("./clients.ts", import.meta.url), "utf8");

function getFunctionSource(name: string) {
  const start = source.indexOf(`export async function ${name}`);
  assert.notEqual(start, -1, `${name} must exist`);

  const nextFunction = source.indexOf("\nexport async function ", start + 1);
  return source.slice(start, nextFunction === -1 ? undefined : nextFunction);
}

test("client wallet query includes inactive clients", () => {
  const walletQuery = getFunctionSource("getClients");

  assert.match(walletQuery, /\.select\([^\n]*is_active/);
  assert.doesNotMatch(walletQuery, /\.eq\("is_active",\s*true\)/);
});

test("new report client options remain limited to active clients", () => {
  const reportOptionsQuery = getFunctionSource("getActiveClientOptions");

  assert.match(reportOptionsQuery, /\.from\("clients"\)/);
  assert.match(reportOptionsQuery, /\.eq\("is_active",\s*true\)/);
});
