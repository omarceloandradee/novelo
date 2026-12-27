import assert from "node:assert/strict";
import test from "node:test";

import { filterClientList, matchesClientName } from "@/lib/clients/search";

test("client name search matches partial text without case or accent differences", () => {
  assert.equal(matchesClientName("Agência São João", "SAO joa"), true);
  assert.equal(matchesClientName("Café do Centro", "cafe"), true);
  assert.equal(matchesClientName("Café do Centro", "agencia"), false);
});

test("client list filters combine name search and active status", () => {
  const clients = [
    { id: "active", name: "Agência São João", is_active: true },
    { id: "inactive", name: "Agencia Sao Joao Inativa", is_active: false },
    { id: "other", name: "Café do Centro", is_active: true },
  ];

  assert.deepEqual(
    filterClientList(clients, "sao joao", "inactive").map(({ id }) => id),
    ["inactive"],
  );
  assert.deepEqual(
    filterClientList(clients, "", "active").map(({ id }) => id),
    ["active", "other"],
  );
  assert.deepEqual(
    filterClientList(clients, "", "all").map(({ id }) => id),
    ["active", "inactive", "other"],
  );
});
