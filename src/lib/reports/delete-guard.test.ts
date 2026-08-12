import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  getReportDeleteBlockMessage,
  getReportDeleteErrorMessage,
} from "@/lib/reports/delete-guard";

describe("getReportDeleteBlockMessage", () => {
  it("retorna null quando o relatório não está em consolidado", () => {
    assert.equal(getReportDeleteBlockMessage([]), null);
  });

  it("orienta remoção do consolidado em rascunho", () => {
    const msg = getReportDeleteBlockMessage([
      {
        consolidatedReportId: "draft-id",
        title: "Semestre 2026",
        status: "draft",
      },
    ]);
    assert.ok(msg !== null, "mensagem não deve ser null");
    assert.match(msg, /Remova-o do consolidado antes de excluir/);
  });

  it("orienta despublicação quando o consolidado está publicado", () => {
    const msg = getReportDeleteBlockMessage([
      {
        consolidatedReportId: "published-id",
        title: "Anual 2026",
        status: "published",
      },
    ]);
    assert.ok(msg !== null, "mensagem não deve ser null");
    assert.match(msg, /consolidado publicado "Anual 2026"/);
  });
});

describe("getReportDeleteErrorMessage", () => {
  it("traduz violação de FK do consolidado", () => {
    const msg = getReportDeleteErrorMessage({ code: "23503", message: "foreign key" });
    assert.ok(msg !== null, "mensagem não deve ser null");
    assert.match(msg, /consolidado/);
  });
});
