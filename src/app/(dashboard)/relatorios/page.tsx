import {
  ExternalLink,
  Eye,
  FileText,
  Files,
  Plus,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ClientLogo } from "@/components/clients/client-logo";
import { DeleteReportDialog } from "@/components/reports/delete-report-dialog";
import { ConsolidatedReportsList } from "@/components/reports/consolidated-reports-list";
import { ConsolidatedReportsFilters } from "@/components/reports/consolidated-reports-filters";
import { ReportStatusBadge } from "@/components/reports/report-status";
import { ReportsLibraryTabs } from "@/components/reports/reports-library-tabs";
import { ReportsFilters } from "@/components/reports/reports-filters";
import { ActionButton } from "@/components/shared/action-button";
import { PageHeader } from "@/components/shared/page-header";
import { AppSurface, IconBox, ToolbarSurface } from "@/components/shared/product-ui";
import { SuccessMessage } from "@/components/shared/success-message";
import { Button } from "@/components/ui/button";
import { getAllClientOptions } from "@/lib/data/clients";
import { listConsolidatedReports } from "@/lib/data/consolidated-reports";
import {
  getReportDeletionAdminState,
  getReports,
  getReportYears,
} from "@/lib/data/reports";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { filterConsolidatedReports } from "@/lib/consolidated-reports/filters";
import { formatReportDate, formatReportPeriod } from "@/lib/reports/format";
import { getPublicReportPath } from "@/lib/reports/public-link";
import { reportFiltersSchema } from "@/lib/validations/report";
import { consolidatedReportFiltersSchema } from "@/lib/validations/consolidated-report";
import { isCurrentDemoReadOnlySession } from "@/lib/demo/session";
import type { ConsolidatedReportFilters } from "@/types/consolidated-report";
import type { ReportFilters } from "@/types/report";

export const metadata: Metadata = { title: "Relatórios" };

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{
    clientId?: string;
    year?: string;
    status?: string;
    statusMessage?: string;
    tipo?: string;
  }>;
}) {
  const rawFilters = await searchParams;
  const isConsolidatedTab = rawFilters.tipo === "consolidados";
  const readOnlyDemo = await isCurrentDemoReadOnlySession();

  if (isConsolidatedTab) {
    const parsedConsolidatedFilters = consolidatedReportFiltersSchema.safeParse({
      clientId: rawFilters.clientId,
      year: rawFilters.year,
      status: rawFilters.status,
    });
    const consolidatedFilters: ConsolidatedReportFilters =
      parsedConsolidatedFilters.success
        ? {
            clientId: parsedConsolidatedFilters.data.clientId || undefined,
            year: parsedConsolidatedFilters.data.year,
            status: parsedConsolidatedFilters.data.status || undefined,
          }
        : {};
    const [allConsolidatedReports, clients, canDeleteReports] = await Promise.all([
      listConsolidatedReports(),
      getAllClientOptions(),
      getReportDeletionAdminState(),
    ]);
    const consolidatedReports = filterConsolidatedReports(
      allConsolidatedReports,
      consolidatedFilters,
    );
    const years = [
      ...new Set([
        new Date().getFullYear(),
        ...allConsolidatedReports.flatMap((report) =>
          report.periodStarts.map((periodStart) => Number(periodStart.slice(0, 4))),
        ),
      ]),
    ]
      .filter((year) => Number.isInteger(year) && year >= 2000 && year <= 2200)
      .toSorted((left, right) => right - left);
    const hasConsolidatedFilters = Boolean(
      consolidatedFilters.clientId ||
        consolidatedFilters.year ||
        consolidatedFilters.status,
    );

    return (
      <div className="space-y-7">
        <PageHeader
          title="Relatórios"
          description="Crie, acompanhe e publique os ciclos mensais dos clientes."
          action={readOnlyDemo ? undefined : (
            <Button asChild>
              <Link href="/relatorios/consolidados/novo">
                <Plus aria-hidden="true" />Novo consolidado
              </Link>
            </Button>
          )}
        />

        <ReportsLibraryTabs activeTab="consolidated" />

        {rawFilters.statusMessage === "consolidatedDeleted" ? (
          <SuccessMessage>Relatório consolidado excluído com sucesso.</SuccessMessage>
        ) : null}

        <AppSurface>
          <div className="space-y-5 p-6 sm:p-8">
            <ToolbarSurface className="bg-transparent p-0 sm:items-start">
              <div className="flex items-center gap-4">
                <IconBox icon={Files} tone="lime" />
                <div>
                  <p className="font-heading text-lg font-semibold">Consolidados</p>
                  <p className="text-xs text-muted-foreground">
                    {consolidatedReports.length}{" "}
                    {consolidatedReports.length === 1
                      ? hasConsolidatedFilters ? "resultado visível" : "consolidado"
                      : hasConsolidatedFilters ? "resultados visíveis" : "consolidados"}
                  </p>
                </div>
              </div>
            </ToolbarSurface>
            <ConsolidatedReportsFilters
              clients={clients}
              years={years}
              filters={consolidatedFilters}
            />
          </div>
          <ConsolidatedReportsList
            reports={consolidatedReports}
            hasFilters={hasConsolidatedFilters}
            canDeleteReports={canDeleteReports}
            readOnlyDemo={readOnlyDemo}
          />
        </AppSurface>
      </div>
    );
  }

  const parsedFilters = reportFiltersSchema.safeParse({
    clientId: rawFilters.clientId,
    year: rawFilters.year,
    status: rawFilters.status,
  });
  const filters: ReportFilters = parsedFilters.success
    ? {
        clientId: parsedFilters.data.clientId || undefined,
        year: parsedFilters.data.year,
        status: parsedFilters.data.status || undefined,
      }
    : {};

  const [reports, clients, years, canDeleteReports] = await Promise.all([
    getReports(filters),
    getAllClientOptions(),
    getReportYears(),
    getReportDeletionAdminState(),
  ]);
  const hasFilters = Boolean(filters.clientId || filters.year || filters.status);

  return (
    <div className="space-y-7">
      <PageHeader
        title="Relatórios"
        description="Crie, acompanhe e publique os ciclos mensais dos clientes."
        action={readOnlyDemo ? undefined : <Button asChild>
          <Link href="/relatorios/novo"><Plus aria-hidden="true" />Novo relatório</Link>
        </Button>}
      />

      <ReportsLibraryTabs activeTab="monthly" />

      {rawFilters.statusMessage === "deleted" ? (
        <SuccessMessage>Relatório excluído com sucesso.</SuccessMessage>
      ) : null}

      <AppSurface>
        <div className="space-y-5 p-6 sm:p-8">
          <ToolbarSurface className="bg-transparent p-0 sm:items-start">
            <div className="flex items-center gap-4">
              <IconBox icon={FileText} tone="lime" />
              <div>
                <p className="font-heading text-lg font-semibold">Biblioteca de relatórios</p>
                <p className="text-xs text-muted-foreground">
                  {reports.length} {reports.length === 1 ? "resultado visível" : "resultados visíveis"}
                </p>
              </div>
            </div>
          </ToolbarSurface>
          <ReportsFilters clients={clients} years={years} filters={filters} />
        </div>

        {reports.length ? (
          <div className="border-t border-border/70 px-4 pb-4 pt-5 sm:px-6 sm:pb-6">
            <div className="space-y-3">
              {reports.map((report) => {
                const periodLabel = formatReportPeriod(report.period_start);
                const totalFields = report.metricTotal + report.leadSourceTotal;
                const filledFields = report.metricFilled + report.leadSourceFilled;
                const progress = totalFields === 0 ? 100 : Math.round((filledFields / totalFields) * 100);

                return (
                  <article
                    key={report.id}
                    className="group rounded-2xl bg-card p-4 text-card-foreground shadow-none transition-colors duration-200 hover:bg-surface-soft sm:p-5"
                  >
                    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(15rem,1fr)_17rem] lg:items-center">
                      <div className="flex min-w-0 items-center gap-4">
                        <ClientLogo
                          name={report.client.name}
                          url={getClientLogoUrl(report.client_logo_url_snapshot)}
                          className="size-14 shrink-0"
                          framed
                        />
                        <div className="min-w-0">
                          <h2 className="font-heading truncate font-semibold tracking-tight">{report.client.name}</h2>
                          <p className="mt-1 text-sm font-medium text-foreground">{periodLabel}</p>
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            Criado em {formatReportDate(report.created_at)}
                          </p>
                        </div>
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="font-medium text-muted-foreground">Preenchimento</span>
                          <span className="font-semibold tabular-nums">{progress}%</span>
                        </div>
                        <div className="progress-track mt-2.5">
                          <div className="progress-fill" style={{ width: `${progress}%` }} />
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-muted-foreground">
                          <span>{report.platformCount} plataformas</span>
                          <span>·</span>
                          <span>{report.metricFilled}/{report.metricTotal} métricas</span>
                          {report.leadSourceTotal > 0 ? <><span>·</span><span>{report.leadSourceFilled}/{report.leadSourceTotal} indicadores</span></> : null}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1 lg:grid lg:w-full lg:grid-cols-[7rem_minmax(0,1fr)]">
                        <div className="w-28 shrink-0">
                          <ReportStatusBadge status={report.status} />
                        </div>
                        <div className="flex items-center gap-1 lg:grid lg:grid-cols-[1.75rem_1.75rem_max-content] lg:justify-self-end">
                          <ActionButton asChild>
                            <Link href={`/relatorios/${report.id}${readOnlyDemo ? "/visualizar" : ""}`} aria-label={`Abrir relatório de ${periodLabel}`}>
                              <Eye aria-hidden="true" />
                            </Link>
                          </ActionButton>
                          {report.status === "published" && report.publicToken ? (
                            <ActionButton asChild>
                              <Link href={getPublicReportPath(report.publicToken)} target="_blank" rel="noopener noreferrer" aria-label="Abrir relatório público">
                                <ExternalLink aria-hidden="true" />
                              </Link>
                            </ActionButton>
                          ) : (
                            <span aria-hidden="true" className="size-7" />
                          )}
                          {canDeleteReports ? (
                            <DeleteReportDialog reportId={report.id} clientName={report.client.name} periodLabel={periodLabel} />
                          ) : (
                            <span aria-hidden="true" className="size-7" />
                          )}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center px-6 py-20 text-center">
            <IconBox icon={FileText} tone="lime" className="size-14 rounded-full" />
            <h2 className="mt-5 text-xl font-semibold">
              {hasFilters ? "Nenhum relatório encontrado" : "Sua biblioteca está vazia"}
            </h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              {hasFilters
                ? "Ajuste ou limpe os filtros para consultar outros períodos."
                : "Crie o primeiro relatório mensal para registrar um snapshot das configurações do cliente."}
            </p>
            {!hasFilters && !readOnlyDemo ? (
              <Button asChild className="mt-6"><Link href="/relatorios/novo"><Plus aria-hidden="true" />Novo relatório</Link></Button>
            ) : null}
          </div>
        )}
      </AppSurface>

    </div>
  );
}
