import { ArrowLeft, CalendarDays, Eye, GitCompareArrows } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { ClientLogo } from "@/components/clients/client-logo";
import { DeleteReportDialog } from "@/components/reports/delete-report-dialog";
import { ReportStatusBadge } from "@/components/reports/report-status";
import { ReportValuesEditor } from "@/components/reports/report-values-editor";
import { SuccessMessage } from "@/components/shared/success-message";
import { Button } from "@/components/ui/button";
import { getClientLogoUrl } from "@/lib/clients/logo";
import {
  getReportDeletionAdminState,
  getReportEditorData,
} from "@/lib/data/reports";
import { formatReportPeriod } from "@/lib/reports/format";
import { uuidSchema } from "@/lib/validations/client";
import { isCurrentDemoReadOnlySession } from "@/lib/demo/session";

export const metadata: Metadata = { title: "Detalhes do relatório" };

export default async function ReportDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ statusMessage?: string }>;
}) {
  if (await isCurrentDemoReadOnlySession()) {
    const { id } = await params;
    if (!uuidSchema.safeParse(id).success) notFound();
    redirect(`/relatorios/${id}/visualizar`);
  }
  const [{ id }, { statusMessage }] = await Promise.all([params, searchParams]);
  if (!uuidSchema.safeParse(id).success) notFound();

  const [editorData, canDeleteReports] = await Promise.all([
    getReportEditorData(id),
    getReportDeletionAdminState(),
  ]);
  if (!editorData) notFound();

  const { report } = editorData;
  const periodLabel = formatReportPeriod(report.period_start);
  const previousPeriodLabel = formatReportPeriod(editorData.previousPeriodStart);
  const metrics = report.platforms.flatMap((platform) => platform.metrics);
  const filledCount = metrics.filter((metric) => metric.value !== null).length +
    report.leadSources.filter((source) => source.value !== null).length;
  const totalCount = metrics.length + report.leadSources.length;
  const progress = totalCount === 0 ? 100 : Math.round((filledCount / totalCount) * 100);

  return (
    <div className="space-y-7">
      <section className="rounded-3xl bg-brand-lime p-6 text-brand-black shadow-elevated sm:p-8 lg:p-9">
        <div className="relative">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex min-w-0 items-start gap-4 sm:items-center sm:gap-5">
              <ClientLogo
                name={report.client.name}
                url={getClientLogoUrl(report.client.logo_url)}
                className="size-16 shrink-0 bg-white sm:size-20"
                framed
                accentColor="#000000"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold wrap-break-word text-brand-black/75">{report.client.name}</p>
                <h1 className="font-heading mt-1 text-3xl font-bold tracking-[-0.045em] sm:text-4xl">{periodLabel}</h1>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <ReportStatusBadge status={report.status} onBrandSurface />
                  <span className="text-xs font-medium text-brand-black/75">
                    {report.platforms.length} plataformas
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="border-brand-black/25 bg-transparent text-brand-black hover:bg-brand-black/10 hover:text-brand-black focus-visible:outline-brand-black" asChild>
                <Link href="/relatorios"><ArrowLeft aria-hidden="true" />Voltar</Link>
              </Button>
              <Button className="bg-brand-black text-brand-lime hover:bg-brand-black/85 active:bg-brand-black/75 focus-visible:outline-brand-black" asChild>
                <Link href={`/relatorios/${report.id}/visualizar`}><Eye aria-hidden="true" />Visualizar relatório</Link>
              </Button>
            </div>
          </div>

          <div className="mt-6 grid gap-3 border-t border-brand-black/20 pt-5 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.25fr]">
            <div className="rounded-2xl bg-brand-black p-4 text-white">
              <p className="flex items-center gap-2 text-xs text-white/75"><CalendarDays className="size-4 text-brand-lime" aria-hidden="true" />Período atual</p>
              <p className="mt-2 font-semibold">{periodLabel}</p>
            </div>
            <div className="rounded-2xl bg-brand-black p-4 text-white">
              <p className="flex items-center gap-2 text-xs text-white/75"><GitCompareArrows className="size-4 text-brand-lime" aria-hidden="true" />Comparação</p>
              <p className="mt-2 font-semibold">{editorData.previousReportExists ? previousPeriodLabel : "Sem histórico anterior"}</p>
            </div>
            <div className="rounded-2xl bg-brand-black p-4 text-white sm:col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between gap-2 text-xs text-white/75"><span>Preenchimento geral</span><span className="font-semibold text-brand-lime tabular-nums">{progress}%</span></div>
              <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/20" aria-hidden="true">
                <div className="h-full rounded-full bg-brand-lime" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-2 text-xs text-white/75">{filledCount} de {totalCount} campos preenchidos</p>
            </div>
          </div>
        </div>
      </section>

      {statusMessage === "created" ? (
        <SuccessMessage>
          Relatório criado com sucesso. As configurações foram registradas no snapshot deste mês.
        </SuccessMessage>
      ) : null}

      <ReportValuesEditor
        reportId={report.id}
        initialStatus={report.status}
        platforms={report.platforms}
        leadSources={report.leadSources}
        previousPeriodLabel={previousPeriodLabel}
        previousReportExists={editorData.previousReportExists}
        previousMetricValues={editorData.previousMetricValues}
        previousLeadSourceValues={editorData.previousLeadSourceValues}
      />

      {canDeleteReports ? (
        <div className="flex justify-end pt-2">
          <DeleteReportDialog reportId={report.id} clientName={report.client.name} periodLabel={periodLabel} redirectAfterDelete />
        </div>
      ) : null}
    </div>
  );
}
