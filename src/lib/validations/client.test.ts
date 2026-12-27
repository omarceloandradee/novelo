import assert from "node:assert/strict";
import test from "node:test";

import { clientFormSchema } from "./client";

test("client form accepts its fields without a client color input", () => {
  const result = clientFormSchema.safeParse({
    name: "Cliente sintético",
    website: "",
    isActive: true,
    platformIds: [],
  });

  assert.equal(result.success, true);
  assert.equal("primaryColor" in clientFormSchema.shape, false);
});
