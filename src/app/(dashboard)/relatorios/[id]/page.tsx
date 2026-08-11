import { ArrowLeft, CalendarDays, Eye, GitCompareArrows } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ClientLogo } from "@/components/clients/client-logo";
import { DeleteReportDialog } from "@/components/reports/delete-report-dialog";
import { ReportStatusBadge } from "@/components/reports/report-status";
import { ReportValuesEditor } from "@/components/reports/report-values-editor";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { getReportEditorData } from "@/lib/data/reports";
import { formatReportPeriod } from "@/lib/reports/format";
import { uuidSchema } from "@/lib/validations/client";

export const metadata: Metadata = { title: "Detalhes do relatório" };

export default async function ReportDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ statusMessage?: string }>;
}) {
  const [{ id }, { statusMessage }] = await Promise.all([params, searchParams]);
  if (!uuidSchema.safeParse(id).success) notFound();

  const editorData = await getReportEditorData(id);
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
      <section className="purple-surface relative overflow-hidden rounded-3xl bg-primary-container p-6 text-white shadow-elevated sm:p-8 lg:p-9">
        <div className="relative">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="flex items-center gap-4 sm:gap-5">
              <ClientLogo
                name={report.client.name}
                url={getClientLogoUrl(report.client.logo_url)}
                className="size-16 rounded-full border-white/10 bg-white sm:size-20"
              />
              <div>
                <p className="text-xs font-medium text-white/45">{report.client.name}</p>
                <h1 className="font-heading mt-1 text-3xl font-bold tracking-[-0.05em] sm:text-4xl">{periodLabel}</h1>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <ReportStatusBadge status={report.status} onDark />
                  <span className="inline-flex h-6 items-center justify-center rounded-full border border-white/10 bg-white/[0.08] px-3 text-xs font-semibold text-white/75">
                    {report.platforms.length} plataformas
                  </span>
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" className="border-white/10 bg-white/10 text-white hover:bg-white/18 hover:text-white" asChild>
                <Link href="/relatorios"><ArrowLeft aria-hidden="true" />Voltar</Link>
              </Button>
              <Button className="bg-white text-novelo-deep hover:bg-novelo-lavender" asChild>
                <Link href={`/relatorios/${report.id}/visualizar`}><Eye aria-hidden="true" />Visualizar relatório</Link>
              </Button>
            </div>
          </div>

          <div className="mt-8 grid gap-3 border-t border-white/10 pt-6 sm:grid-cols-[1fr_1fr_1.25fr]">
            <div className="rounded-xl bg-white/[0.07] p-4">
              <p className="flex items-center gap-2 text-xs text-white/42"><CalendarDays className="size-3.5" />Período atual</p>
              <p className="mt-2 font-semibold">{periodLabel}</p>
            </div>
            <div className="rounded-xl bg-white/[0.07] p-4">
              <p className="flex items-center gap-2 text-xs text-white/42"><GitCompareArrows className="size-3.5" />Comparação</p>
              <p className="mt-2 font-semibold">{editorData.previousReportExists ? previousPeriodLabel : "Sem histórico anterior"}</p>
            </div>
            <div className="rounded-xl bg-white/[0.07] p-4">
              <div className="flex items-center justify-between text-xs text-white/48"><span>Preenchimento geral</span><span>{progress}%</span></div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-novelo-lilac" style={{ width: `${progress}%` }} />
              </div>
              <p className="mt-2 text-xs text-white/42">{filledCount} de {totalCount} campos preenchidos</p>
            </div>
          </div>
        </div>
      </section>

      {statusMessage === "created" ? (
        <Alert className="border-emerald-200 bg-emerald-50 dark:border-emerald-400/25 dark:bg-emerald-400/10">
          <AlertDescription className="text-foreground">
            Relatório criado com sucesso. As configurações foram registradas no snapshot deste mês.
          </AlertDescription>
        </Alert>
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

      <div className="flex justify-end pt-2">
        <DeleteReportDialog reportId={report.id} clientName={report.client.name} periodLabel={periodLabel} redirectAfterDelete />
      </div>
    </div>
  );
}
