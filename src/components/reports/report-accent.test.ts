import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { displayReportAccent } from "./report-accent";

describe("report accent presentation", () => {
  it("uses the current brand for the former Novelo default", () => {
    assert.equal(displayReportAccent("#483EA2"), undefined);
    assert.equal(displayReportAccent("#483ea2"), undefined);
    assert.equal(displayReportAccent(null), undefined);
  });

  it("preserves other client colors", () => {
    assert.equal(displayReportAccent("#654321"), "#654321");
  });
});
