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

test("normaliza caminhos permitidos e preserva a codificação da query interna", () => {
  assert.equal(
    getSafeInternalReturnPath("/relatorios/../c/token_1?filtro=a%26b#painel", origin),
    "/c/token_1?filtro=a%26b#painel",
  );
  assert.equal(
    getSafeInternalReturnPath("/relatorios/consolidados/abc-123/visualizar", origin),
    "/relatorios/consolidados/abc-123/visualizar",
  );
});

test("restringe o retorno a rotas internas de visualização permitidas", () => {
  for (const value of [
    "/login",
    "/r/token/imprimir",
    "/relatorios/%2fabc",
    "/relatorios/%252fabc",
    "//novelo.example/relatorios",
    "/.//dashboard",
    "https://novelo.example/dashboard",
  ]) {
    assert.equal(getSafeInternalReturnPath(value, origin), null, value);
  }
});
