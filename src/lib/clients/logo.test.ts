import assert from "node:assert/strict";
import test from "node:test";

import { removeClientLogoIfNoSnapshotReferences } from "./logo-retention";

type QueryResult = {
  count: number | null;
  error: { message: string } | null;
};

function createSupabaseMock(results: {
  clients?: QueryResult;
  reports?: QueryResult;
  consolidatedReports?: QueryResult;
}) {
  const queries: Array<{ table: string; column: string; value: string }> = [];
  const removedPaths: string[][] = [];

  const queryFor = (table: string): QueryResult =>
    (table === "clients"
      ? results.clients
      : table === "reports"
        ? results.reports
        : results.consolidatedReports) ?? { count: 0, error: null };

  const supabase = {
    from(table: string) {
      return {
        select() {
          return {
            eq(column: string, value: string) {
              queries.push({ table, column, value });
              return queryFor(table);
            },
          };
        },
      };
    },
    storage: {
      from() {
        return {
          async remove(paths: string[]) {
            removedPaths.push(paths);
            return { error: null };
          },
        };
      },
    },
  };

  return { supabase, queries, removedPaths };
}

test("remove logo somente quando nenhum snapshot mensal ou consolidado a referencia", async () => {
  const { supabase, queries, removedPaths } = createSupabaseMock({});

  const removed = await removeClientLogoIfNoSnapshotReferences(
    supabase as never,
    "client-1/logo-antiga.webp",
    async (path) => {
      removedPaths.push([path]);
    },
  );

  assert.equal(removed, true);
  assert.deepEqual(removedPaths, [["client-1/logo-antiga.webp"]]);
  assert.deepEqual(queries, [
    {
      table: "clients",
      column: "logo_url",
      value: "client-1/logo-antiga.webp",
    },
    {
      table: "reports",
      column: "client_logo_url_snapshot",
      value: "client-1/logo-antiga.webp",
    },
    {
      table: "consolidated_reports",
      column: "client_logo_url_snapshot",
      value: "client-1/logo-antiga.webp",
    },
  ]);
});

test("preserva logo referenciada por snapshot mensal", async () => {
  const { supabase, queries, removedPaths } = createSupabaseMock({
    reports: { count: 1, error: null },
  });

  const removed = await removeClientLogoIfNoSnapshotReferences(
    supabase as never,
    "client-1/logo-mensal.webp",
    async (path) => {
      removedPaths.push([path]);
    },
  );

  assert.equal(removed, false);
  assert.equal(queries.length, 2);
  assert.deepEqual(removedPaths, []);
});

test("preserva a logo atual mesmo sem snapshots", async () => {
  const { supabase, queries, removedPaths } = createSupabaseMock({
    clients: { count: 1, error: null },
  });
  const removed = await removeClientLogoIfNoSnapshotReferences(
    supabase as never,
    "client-1/logo-atual.webp",
    async (path) => { removedPaths.push([path]); },
  );
  assert.equal(removed, false);
  assert.equal(queries.length, 1);
  assert.deepEqual(removedPaths, []);
});

test("preserva logo referenciada por consolidated report draft ou published", async (t) => {
  for (const status of ["draft", "published"]) {
    await t.test(status, async () => {
      const { supabase, removedPaths } = createSupabaseMock({
        consolidatedReports: { count: 1, error: null },
      });

      const removed = await removeClientLogoIfNoSnapshotReferences(
        supabase as never,
        `client-1/logo-${status}.webp`,
        async (path) => {
          removedPaths.push([path]);
        },
      );

      assert.equal(removed, false);
      assert.deepEqual(removedPaths, []);
    });
  }
});

test("não remove logo quando a consulta de referências falha", async () => {
  const { supabase, removedPaths } = createSupabaseMock({
    consolidatedReports: { count: null, error: { message: "query_failed" } },
  });

  await assert.rejects(
    removeClientLogoIfNoSnapshotReferences(
      supabase as never,
      "client-1/logo.webp",
      async (path) => {
        removedPaths.push([path]);
      },
    ),
    /query_failed/,
  );
  assert.deepEqual(removedPaths, []);
});

test("não consulta nem remove quando não há path", async () => {
  const { supabase, queries, removedPaths } = createSupabaseMock({});

  const removed = await removeClientLogoIfNoSnapshotReferences(
    supabase as never,
    null,
    async (path) => {
      removedPaths.push([path]);
    },
  );

  assert.equal(removed, false);
  assert.deepEqual(queries, []);
  assert.deepEqual(removedPaths, []);
});
