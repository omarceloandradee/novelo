import assert from "node:assert/strict";
import test from "node:test";

import { hasActiveAppAccess } from "@/lib/auth/app-access";

test("hasActiveAppAccess permite somente registros ativos", () => {
  assert.equal(hasActiveAppAccess({ is_active: true }), true);
  assert.equal(hasActiveAppAccess({ is_active: false }), false);
  assert.equal(hasActiveAppAccess(null), false);
  assert.equal(hasActiveAppAccess(undefined), false);
});
