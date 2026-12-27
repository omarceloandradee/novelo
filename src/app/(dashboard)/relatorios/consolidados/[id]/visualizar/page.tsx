import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ConsolidatedPublishedReportView } from "@/components/reports/consolidated-published-report-view";
import { ReportPreviewToolbar } from "@/components/reports/report-preview-toolbar";
import { ConsolidatedReportView } from "@/components/reports/dashboard/consolidated-report-view";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  getConsolidatedPreviewData,
  getConsolidatedReport,
} from "@/lib/data/consolidated-reports";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { uuidSchema } from "@/lib/validations/client";
import { parseConsolidatedPublishedPayload } from "@/lib/validations/consolidated-published-payload";

export const metadata: Metadata = { title: "Visualizar consolidado" };

export default async function ConsolidatedReportPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();

  const consolidated = await getConsolidatedReport(id);
  if (!consolidated) notFound();

  const returnLabel = consolidated.status === "published"
    ? "Voltar ao publicado"
    : "Voltar ao rascunho";

  if (consolidated.status === "published") {
    const payload = parseConsolidatedPublishedPayload(
      consolidated.published_payload,
    );

    return (
      <div className="report-admin-preview space-y-7 pb-10">
        <ReportPreviewToolbar
          title="Prévia do consolidado"
          description="Visualização do snapshot congelado que será exibido no link público."
          href={`/relatorios/consolidados/${consolidated.id}`}
          backLabel={returnLabel}
        />

        {payload ? (
          <ConsolidatedPublishedReportView payload={payload} />
        ) : (
          <Alert variant="destructive">
            <AlertDescription>
              Não foi possível carregar o snapshot publicado.
            </AlertDescription>
          </Alert>
        )}
      </div>
    );
  }

  const preview = await getConsolidatedPreviewData(id);
  if (!preview) notFound();

  const { reports } = preview;

  return (
    <div className="report-admin-preview space-y-7 pb-10">
      <ReportPreviewToolbar
        title="Prévia do consolidado"
        description="Visualização dinâmica da composição atual. Nenhum link público ou snapshot é gerado nesta etapa."
        href={`/relatorios/consolidados/${consolidated.id}`}
        backLabel={returnLabel}
      />

      {reports.length < 2 ? (
        <Alert variant="destructive">
          <AlertDescription>
            Este consolidado precisa de pelo menos dois relatórios mensais para ser visualizado.
          </AlertDescription>
        </Alert>
      ) : (
        <ConsolidatedReportView
          title={consolidated.title}
          clientName={consolidated.client_name_snapshot}
          logoUrl={getClientLogoUrl(consolidated.client_logo_url_snapshot)}
          periods={reports.map(({ period, dashboardData }) => ({ periodStart: period.periodStart, data: dashboardData }))}
        />
      )}
    </div>
  );
}
