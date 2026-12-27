"use client";

import { ReportDeletionDialog } from "@/components/reports/report-deletion-dialog";

export function DeleteConsolidatedReportDialog({
  consolidatedReportId,
  title,
}: {
  consolidatedReportId: string;
  title: string;
}) {
  return (
    <ReportDeletionDialog
      recordType="consolidated"
      recordId={consolidatedReportId}
      title={title}
      description="A composição será removida. Os relatórios mensais de origem continuarão intactos."
      label="Excluir relatório consolidado"
      successHref="/relatorios?tipo=consolidados&statusMessage=consolidatedDeleted"
    />
  );
}
