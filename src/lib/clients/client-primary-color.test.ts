import assert from "node:assert/strict";
import test from "node:test";

import {
  DEFAULT_CLIENT_PRIMARY_COLOR,
  resolveClientPrimaryColorForSave,
} from "./client-primary-color";

test("new clients receive the institutional color", () => {
  assert.equal(
    resolveClientPrimaryColorForSave(true, null),
    DEFAULT_CLIENT_PRIMARY_COLOR,
  );
});

test("editing a client preserves its stored color, including null", () => {
  assert.equal(resolveClientPrimaryColorForSave(false, "#123456"), "#123456");
  assert.equal(resolveClientPrimaryColorForSave(false, null), null);
});
