import assert from "node:assert/strict";
import test from "node:test";

import { getActionError } from "@/lib/actions/result";
import {
  passwordSettingsSchema,
  themePreferenceSchema,
} from "@/lib/validations/settings";

test("themePreferenceSchema aceita somente os temas suportados", () => {
  assert.equal(themePreferenceSchema.parse("light"), "light");
  assert.equal(themePreferenceSchema.parse("dark"), "dark");
  assert.equal(themePreferenceSchema.parse("system"), "system");
  assert.equal(themePreferenceSchema.safeParse("custom").success, false);
});

test("passwordSettingsSchema valida comprimento minimo e confirmacao", () => {
  assert.equal(
    passwordSettingsSchema.safeParse({
      currentPassword: "senha-atual-segura",
      password: "nova-senha-segura",
      confirmPassword: "nova-senha-segura",
    }).success,
    true,
  );

  assert.equal(
    passwordSettingsSchema.safeParse({
      currentPassword: "senha-atual-segura",
      password: "curta",
      confirmPassword: "curta",
    }).success,
    false,
  );

  assert.equal(
    passwordSettingsSchema.safeParse({
      currentPassword: "",
      password: "nova-senha-segura",
      confirmPassword: "nova-senha-segura",
    }).success,
    false,
  );

  assert.equal(
    passwordSettingsSchema.safeParse({
      currentPassword: "senha-atual-segura",
      password: "nova-senha-segura",
      confirmPassword: "senha-diferente",
    }).success,
    false,
  );
});

test("getActionError não expõe detalhes internos", () => {
  const result = getActionError(new Error('relation "clients" does not exist'));

  assert.equal(result.success, false);
  assert.equal(result.message, "Não foi possível concluir a operação. Tente novamente.");
});
