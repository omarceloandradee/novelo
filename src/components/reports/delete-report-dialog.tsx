"use client";

import { ReportDeletionDialog } from "@/components/reports/report-deletion-dialog";

type DeleteReportDialogProps = {
  reportId: string;
  clientName: string;
  periodLabel: string;
  redirectAfterDelete?: boolean;
};

export function DeleteReportDialog({
  reportId,
  clientName,
  periodLabel,
  redirectAfterDelete = false,
}: DeleteReportDialogProps) {
  return (
    <ReportDeletionDialog
      recordType="monthly"
      recordId={reportId}
      title={clientName + " · " + periodLabel}
      description="Os dados e snapshots deste relatório mensal serão removidos. Relatórios usados em consolidados e relatórios já publicados permanecem protegidos."
      label="Excluir relatório"
      successHref={redirectAfterDelete ? "/relatorios?statusMessage=deleted" : undefined}
    />
  );
}
