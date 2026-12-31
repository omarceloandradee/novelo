import assert from "node:assert/strict";
import test from "node:test";

import { fetchAllRows } from "@/lib/data/pagination";

test("fetchAllRows reads every range until the authorized total is complete", async () => {
  const rows = Array.from({ length: 1_203 }, (_, index) => index);
  const ranges: [number, number][] = [];

  const result = await fetchAllRows(async (from, to) => {
    ranges.push([from, to]);
    return {
      data: rows.slice(from, to + 1),
      error: null,
      count: rows.length,
    };
  });

  assert.deepEqual(result, rows);
  assert.deepEqual(ranges, [
    [0, 499],
    [500, 999],
    [1_000, 1_499],
  ]);
});

test("fetchAllRows stops at the final short page when count is unavailable", async () => {
  const rows = ["one", "two", "three"];
  let requestCount = 0;

  const result = await fetchAllRows(async (from, to) => {
    requestCount += 1;
    return { data: rows.slice(from, to + 1), error: null };
  });

  assert.deepEqual(result, rows);
  assert.equal(requestCount, 1);
});
