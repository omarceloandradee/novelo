import assert from "node:assert/strict";
import test from "node:test";

import { getSafeInternalReturnPath } from "@/lib/reports/print-return-to";

const origin = "https://novelo.example";

test("getSafeInternalReturnPath preserva caminhos internos, query e hash", () => {
  assert.equal(getSafeInternalReturnPath("/relatorios", origin), "/relatorios");
  assert.equal(getSafeInternalReturnPath("/relatorios/123", origin), "/relatorios/123");
  assert.equal(
    getSafeInternalReturnPath("/relatorios/123?tab=resumo", origin),
    "/relatorios/123?tab=resumo",
  );
  assert.equal(getSafeInternalReturnPath("/r/abc123", origin), "/r/abc123");
  assert.equal(getSafeInternalReturnPath("/dashboard#topo", origin), "/dashboard#topo");
});

test("getSafeInternalReturnPath rejeita destinos externos e esquemas perigosos", () => {
  for (const value of [
    "//evil.example",
    "/\\\\evil.example",
    "/%5C%5Cevil.example",
    "https://evil.example",
    "http://evil.example",
    "javascript:alert(1)",
    "data:text/html,test",
    "https://novelo.example@evil.example",
    "",
    "%",
  ]) {
    assert.equal(getSafeInternalReturnPath(value, origin), null, value);
  }
});

test("getSafeInternalReturnPath rejeita o payload codificado de returnTo", () => {
  const returnTo = new URL(
    "https://novelo.example/imprimir/id?returnTo=/%5C%5Cevil.example",
  ).searchParams.get("returnTo");

  assert.equal(returnTo, "/\\\\evil.example");
  assert.equal(getSafeInternalReturnPath(returnTo ?? undefined, origin), null);
});
