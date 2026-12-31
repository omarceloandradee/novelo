import { ArrowLeft, CalendarRange, Eye } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { ClientLogo } from "@/components/clients/client-logo";
import { ConsolidatedPublicationControls } from "@/components/reports/consolidated-publication-controls";
import { ConsolidatedReportForm } from "@/components/reports/consolidated-report-form";
import { ConsolidatedReportStatusBadge } from "@/components/reports/consolidated-report-status";
import { DeleteConsolidatedReportDialog } from "@/components/reports/delete-consolidated-report-dialog";
import { AppSurface, IconBox, SectionHeading } from "@/components/shared/product-ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  getAvailablePublishedReports,
  getConsolidatedReport,
  getConsolidatedReportPublicLink,
} from "@/lib/data/consolidated-reports";
import { getReportDeletionAdminState } from "@/lib/data/reports";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { formatReportPeriod } from "@/lib/reports/format";
import { uuidSchema } from "@/lib/validations/client";
import { isCurrentDemoReadOnlySession } from "@/lib/demo/session";

export const metadata: Metadata = { title: "Consolidado" };

export default async function ConsolidatedReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (await isCurrentDemoReadOnlySession()) {
    const { id } = await params;
    if (!uuidSchema.safeParse(id).success) notFound();
    redirect(`/relatorios/consolidados/${id}/visualizar`);
  }
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();

  const [consolidated, canDeleteReports] = await Promise.all([
    getConsolidatedReport(id),
    getReportDeletionAdminState(),
  ]);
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
      <header className="rounded-3xl bg-brand-lime p-6 text-brand-black shadow-elevated sm:p-8 lg:p-9">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
          <div className="flex min-w-0 items-start gap-4 sm:items-center">
            <ClientLogo
              name={consolidated.client_name_snapshot}
              url={getClientLogoUrl(consolidated.client_logo_url_snapshot)}
              framed accentColor="#000000" className="size-16 shrink-0 bg-white sm:size-20"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold wrap-break-word text-brand-black/75">{consolidated.client_name_snapshot}</p>
              <h1 className="font-heading mt-1 text-3xl font-bold tracking-tight wrap-break-word sm:text-4xl">{consolidated.title}</h1>
              <div className="mt-3"><ConsolidatedReportStatusBadge status={consolidated.status} onBrandSurface /></div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="border-brand-black/25 bg-transparent text-brand-black hover:bg-brand-black/10 hover:text-brand-black focus-visible:outline-brand-black" asChild>
              <Link href="/relatorios?tipo=consolidados"><ArrowLeft aria-hidden="true" />Voltar</Link>
            </Button>
            <Button className="bg-brand-black text-brand-lime hover:bg-brand-black/85 focus-visible:outline-brand-black" asChild>
              <Link href={`/relatorios/consolidados/${consolidated.id}/visualizar`}><Eye aria-hidden="true" />Visualizar</Link>
            </Button>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl bg-brand-black px-4 py-3 text-white">
          <IconBox icon={CalendarRange} tone="lime" size="sm" />
          <p className="font-semibold">{consolidated.periods.length} {consolidated.periods.length === 1 ? "período selecionado" : "períodos selecionados"}</p>
          {consolidated.periods.length > 0 ? (
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-white/80">
              {consolidated.periods.map((period) => <li key={period.id}>{formatReportPeriod(period.periodStart)}</li>)}
            </ul>
          ) : null}
        </div>
      </header>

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
            <Alert className="border-warning/30 bg-warning-soft text-warning">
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
          </div>
          </AppSurface>
        </>
      )}
      {canDeleteReports ? (
        <div className="flex justify-end">
          <DeleteConsolidatedReportDialog
            consolidatedReportId={consolidated.id}
            title={consolidated.title}
          />
        </div>
      ) : null}
    </div>
  );
}
