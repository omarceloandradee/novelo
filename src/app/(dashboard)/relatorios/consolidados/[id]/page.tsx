import { ArrowLeft, Eye, Files } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ClientLogo } from "@/components/clients/client-logo";
import { ConsolidatedPublicationControls } from "@/components/reports/consolidated-publication-controls";
import { ConsolidatedReportForm } from "@/components/reports/consolidated-report-form";
import { ConsolidatedReportStatusBadge } from "@/components/reports/consolidated-report-status";
import { DeleteConsolidatedReportDialog } from "@/components/reports/delete-consolidated-report-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { AppSurface, IconBox, SectionHeading } from "@/components/shared/product-ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  getAvailablePublishedReports,
  getConsolidatedReport,
  getConsolidatedReportPublicLink,
} from "@/lib/data/consolidated-reports";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { formatReportPeriod } from "@/lib/reports/format";
import { uuidSchema } from "@/lib/validations/client";

export const metadata: Metadata = { title: "Consolidado" };

export default async function ConsolidatedReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();

  const consolidated = await getConsolidatedReport(id);
  if (!consolidated) notFound();

  const [availableReports, publicLink] = await Promise.all([
    consolidated.status === "draft"
      ? getAvailablePublishedReports(consolidated.client_id)
      : Promise.resolve([]),
    getConsolidatedReportPublicLink(consolidated.id),
  ]);
  const unavailablePeriods = consolidated.periods.filter(
    (period) => period.status !== "published",
  );

  return (
    <div className="space-y-7">
      <PageHeader
        title={consolidated.title}
        description={`Cliente: ${consolidated.client_name_snapshot}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link href="/relatorios?tipo=consolidados">
                <ArrowLeft aria-hidden="true" />Voltar
              </Link>
            </Button>
            <Button asChild>
              <Link href={`/relatorios/consolidados/${consolidated.id}/visualizar`}>
                <Eye aria-hidden="true" />Visualizar
              </Link>
            </Button>
          </div>
        }
      />

      <AppSurface>
        <div className="grid gap-5 p-6 sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center">
          {consolidated.client_logo_url_snapshot ? (
            <ClientLogo
              name={consolidated.client_name_snapshot}
              url={getClientLogoUrl(consolidated.client_logo_url_snapshot)}
            />
          ) : (
            <IconBox icon={Files} tone="violet" size="lg" />
          )}
          <div>
            <p className="text-sm text-muted-foreground">Cliente</p>
            <p className="font-heading mt-1 text-xl font-semibold">
              {consolidated.client_name_snapshot}
            </p>
            <p className="mt-2 text-sm text-muted-foreground">
              {consolidated.periods.length} {consolidated.periods.length === 1 ? "mês" : "meses"} selecionados
            </p>
          </div>
          <ConsolidatedReportStatusBadge status={consolidated.status} />
        </div>
      </AppSurface>

      {consolidated.status === "draft" ? (
        <>
          <ConsolidatedPublicationControls
            consolidatedReportId={consolidated.id}
            initialStatus={consolidated.status}
            initialToken={null}
            expiresAt={publicLink?.expires_at ?? null}
            canPublish={
              consolidated.periods.length >= 2 && unavailablePeriods.length === 0
            }
          />
          {unavailablePeriods.length ? (
            <Alert className="border-amber-200 bg-amber-50 dark:border-amber-400/25 dark:bg-amber-400/10">
              <AlertDescription>
                Alguns períodos desta composição não estão mais publicados. Eles foram preservados para revisão, mas uma nova gravação só será aceita com períodos publicados.
              </AlertDescription>
            </Alert>
          ) : null}
          <ConsolidatedReportForm
            client={{ id: consolidated.client_id, name: consolidated.client_name_snapshot }}
            reports={availableReports}
            selectedPeriods={consolidated.periods}
            consolidatedReportId={consolidated.id}
            initialTitle={consolidated.title}
          />
          <div className="flex justify-end">
            <DeleteConsolidatedReportDialog
              consolidatedReportId={consolidated.id}
              title={consolidated.title}
            />
          </div>
        </>
      ) : (
        <>
          <ConsolidatedPublicationControls
            consolidatedReportId={consolidated.id}
            initialStatus={consolidated.status}
            initialToken={publicLink?.is_active && !publicLink.revoked_at ? publicLink.token : null}
            expiresAt={publicLink?.expires_at ?? null}
          />
          <AppSurface>
          <div className="space-y-5 p-6 sm:p-8">
            <SectionHeading
              title="Composição publicada"
              description="Este relatório está em modo somente leitura. Despublique para editar o título ou a composição."
            />
            <div className="flex flex-wrap gap-2">
              {consolidated.periods.map((period) => (
                <span key={period.id} className="rounded-full bg-muted px-3 py-1.5 text-sm font-medium">
                  {formatReportPeriod(period.periodStart)}
                </span>
              ))}
            </div>
          </div>
          </AppSurface>
        </>
      )}
    </div>
  );
}
