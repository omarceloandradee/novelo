import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { removeClientLogoIfNoSnapshotReferences } from "./logo-retention";

function makeSupabase(counts: Record<string, number>, failures: Record<string, Error> = {}) {
  return {
    from(table: string) {
      const result = { count: counts[table] ?? 0, error: failures[table] ?? null };
      const query = {
        select() { return this; },
        eq() { return this; },
        then(resolve: (value: typeof result) => unknown, reject?: (reason: unknown) => unknown) {
          return Promise.resolve(result).then(resolve, reject);
        },
      };
      return query;
    },
  };
}

describe("removeClientLogoIfNoSnapshotReferences", () => {
  it("removes a logo only after all live and snapshot references are absent", async () => {
    const removed: string[] = [];
    const result = await removeClientLogoIfNoSnapshotReferences(
      makeSupabase({ clients: 0, reports: 0, consolidated_reports: 0 }) as never,
      "synthetic-client/logo.webp",
      async (path) => { removed.push(path); },
    );

    assert.equal(result, true);
    assert.deepEqual(removed, ["synthetic-client/logo.webp"]);
  });

  it("preserves a logo still referenced by a client or report snapshot", async () => {
    for (const reference of ["clients", "reports", "consolidated_reports"]) {
      const removed: string[] = [];
      const result = await removeClientLogoIfNoSnapshotReferences(
        makeSupabase({ clients: 0, reports: 0, consolidated_reports: 0, [reference]: 1 }) as never,
        "synthetic-client/logo.webp",
        async (path) => { removed.push(path); },
      );

      assert.equal(result, false, `${reference} reference must retain the object`);
      assert.deepEqual(removed, []);
    }
  });

  it("does not remove a logo if reference lookup fails", async () => {
    const removed: string[] = [];
    await assert.rejects(
      removeClientLogoIfNoSnapshotReferences(
        makeSupabase({ clients: 0 }, { clients: new Error("synthetic lookup failure") }) as never,
        "synthetic-client/logo.webp",
        async (path) => { removed.push(path); },
      ),
      /synthetic lookup failure/,
    );
    assert.deepEqual(removed, []);
  });
});
