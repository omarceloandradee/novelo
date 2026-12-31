import assert from "node:assert/strict";
import test from "node:test";

import { isReadOnlyDemoUser } from "@/lib/demo/mode";

test("somente sessões anônimas recebem modo de demonstração quando habilitado", () => {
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
