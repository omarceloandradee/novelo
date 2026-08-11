import assert from "node:assert/strict";
import test from "node:test";

import { getLoginErrorMessage } from "@/lib/auth/login-errors";

test("getLoginErrorMessage não diferencia credenciais inválidas", () => {
  assert.equal(
    getLoginErrorMessage({ status: 400, code: "invalid_credentials" }),
    "E-mail ou senha inválidos.",
  );
  assert.equal(
    getLoginErrorMessage({ status: 401 }), "E-mail ou senha inválidos.");
});

test("getLoginErrorMessage trata CAPTCHA e limite de tentativas sem expor detalhes", () => {
  assert.equal(
    getLoginErrorMessage({ code: "captcha_failed" }),
    "A verificação de segurança não pôde ser concluída.",
  );
  assert.equal(
    getLoginErrorMessage({ status: 429 }),
    "Muitas tentativas. Aguarde alguns instantes e tente novamente.",
  );
});
