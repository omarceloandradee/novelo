import assert from "node:assert/strict";
import test from "node:test";

import { hasActiveAppAccess } from "@/lib/auth/app-access";
import { isReadOnlyDemoUser } from "@/lib/demo/mode";

test("hasActiveAppAccess permite somente registros ativos", () => {
  assert.equal(hasActiveAppAccess({ is_active: true }), true);
  assert.equal(hasActiveAppAccess({ is_active: false }), false);
  assert.equal(hasActiveAppAccess(null), false);
  assert.equal(hasActiveAppAccess(undefined), false);
});

test("demo grants route access only to anonymous sessions when enabled", () => {
  const previous = process.env.NEXT_PUBLIC_DEMO_MODE;
  try {
    process.env.NEXT_PUBLIC_DEMO_MODE = "true";
    assert.equal(isReadOnlyDemoUser(true), true);
    assert.equal(isReadOnlyDemoUser(false), false);
    process.env.NEXT_PUBLIC_DEMO_MODE = "false";
    assert.equal(isReadOnlyDemoUser(true), false);
  } finally {
    if (previous === undefined) delete process.env.NEXT_PUBLIC_DEMO_MODE;
    else process.env.NEXT_PUBLIC_DEMO_MODE = previous;
  }
});
