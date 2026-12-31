import { TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ReportDashboard } from "@/components/reports/dashboard/report-dashboard";
import { ReportPreviewToolbar } from "@/components/reports/report-preview-toolbar";
import { PublicationControls } from "@/components/reports/publication-controls";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  getReportDashboardDataWithPublicationSettings,
  getReportPublicLink,
} from "@/lib/data/reports";
import { uuidSchema } from "@/lib/validations/client";

export const metadata: Metadata = {
  title: "Visualizar relatório",
  robots: { index: false, follow: false },
};

export default async function ReportPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();

  const [previewData, publicLink] = await Promise.all([
    getReportDashboardDataWithPublicationSettings(id),
    getReportPublicLink(id),
  ]);
  if (!previewData) notFound();
  const { dashboardData, allowUnpublishedPreviousComparison } = previewData;

  return (
    <div className="report-admin-preview space-y-6">
      <div data-print="hide" className="space-y-4">
        <ReportPreviewToolbar title="Prévia do relatório"
          href={`/relatorios/${dashboardData.report.id}`} backLabel="Voltar para edição" />
        {dashboardData.report.status === "draft" ? (
          <Alert className="rounded-xl border-warning/30 bg-warning-soft text-warning">
            <TriangleAlert aria-hidden="true" />
            <AlertDescription>
              Este relatório ainda está em rascunho.
            </AlertDescription>
          </Alert>
        ) : null}
        <PublicationControls
          reportId={dashboardData.report.id}
          initialStatus={dashboardData.report.status}
          initialToken={publicLink?.is_active && !publicLink.revoked_at ? publicLink.token : null}
          expiresAt={publicLink?.expires_at ?? null}
          initialAllowUnpublishedPreviousComparison={allowUnpublishedPreviousComparison}
        />
      </div>

      <div data-print="report-frame" className="mx-auto max-w-6xl">
        <ReportDashboard data={dashboardData} />
      </div>
    </div>
  );
}
