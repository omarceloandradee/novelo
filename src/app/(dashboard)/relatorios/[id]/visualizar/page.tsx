import { ArrowLeft, Eye, TriangleAlert } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ReportDashboard } from "@/components/reports/dashboard/report-dashboard";
import { PublicationControls } from "@/components/reports/publication-controls";
import { IconBox, ToolbarSurface } from "@/components/shared/product-ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
    <div className="space-y-6">
      <div data-print="hide" className="space-y-4">
        <ToolbarSurface className="surface-panel flex flex-col gap-4 bg-card p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <IconBox icon={Eye} tone="dark" />
            <div>
              <p className="font-semibold text-primary">Prévia do relatório</p>
              <p className="text-xs text-muted-foreground">Visualização final e controles de publicação</p>
            </div>
          </div>
          <Button variant="outline" asChild>
            <Link href={`/relatorios/${dashboardData.report.id}`}>
              <ArrowLeft aria-hidden="true" />
              Voltar para edição
            </Link>
          </Button>
        </ToolbarSurface>
        {dashboardData.report.status === "draft" ? (
          <Alert className="rounded-xl border-amber-200 bg-amber-50">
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
