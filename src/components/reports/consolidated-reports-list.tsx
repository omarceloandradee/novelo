import { CalendarRange, Eye, Files } from "lucide-react";
import Link from "next/link";

import { ClientLogo } from "@/components/clients/client-logo";
import { DeleteConsolidatedReportDialog } from "@/components/reports/delete-consolidated-report-dialog";
import { ConsolidatedReportStatusBadge } from "@/components/reports/consolidated-report-status";
import { ActionButton } from "@/components/shared/action-button";
import { IconBox } from "@/components/shared/product-ui";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { formatReportDate, formatReportPeriod } from "@/lib/reports/format";
import type { ConsolidatedReportListItem } from "@/types/consolidated-report";

export function ConsolidatedReportsList({
  reports,
  hasFilters = false,
  canDeleteReports = false,
  readOnlyDemo = false,
}: {
  reports: ConsolidatedReportListItem[];
  hasFilters?: boolean;
  canDeleteReports?: boolean;
  readOnlyDemo?: boolean;
}) {
  if (!reports.length) {
    return (
      <div className="flex flex-col items-center px-6 py-20 text-center">
        <IconBox icon={Files} tone="lime" className="size-14 rounded-full" />
        <h2 className="mt-5 text-xl font-semibold">
          {hasFilters
            ? "Nenhum relatório consolidado encontrado."
            : "Nenhum relatório consolidado criado."}
        </h2>
        <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          {hasFilters
            ? "Ajuste ou limpe os filtros para consultar outros consolidados."
            : "Re\u00fana dois ou mais relat\u00f3rios mensais publicados em uma \u00fanica leitura."}
        </p>
      </div>
    );
  }

  return (
    <div className="border-t border-border/70 px-4 pb-4 pt-5 sm:px-6 sm:pb-6">
      <div className="space-y-3">
        {reports.map((report) => {
          const firstPeriod = report.periodStarts[0];
          const lastPeriod = report.periodStarts.at(-1);
          return (
            <article
              key={report.id}
              className="group rounded-2xl bg-card p-4 text-card-foreground shadow-none transition-colors duration-200 hover:bg-surface-soft sm:p-5"
            >
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(16rem,1fr)_13rem] lg:items-center">
                <div className="flex min-w-0 items-center gap-4">
                  <ClientLogo
                    name={report.clientName}
                    url={getClientLogoUrl(report.clientLogoPath)}
                    className="size-14 shrink-0"
                    framed
                  />
                  <div className="min-w-0">
                    <h2 className="font-heading truncate font-semibold tracking-tight">{report.title}</h2>
                    <p className="mt-1 text-sm font-medium text-foreground">{report.clientName}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Atualizado em {formatReportDate(report.updatedAt)}
                    </p>
                  </div>
                </div>

                <div className="min-w-0 space-y-2">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <IconBox
                      icon={CalendarRange}
                      tone="lime"
                      size="sm"
                      className="size-6 [&_svg]:size-3"
                    />
                    {report.periodStarts.length} {report.periodStarts.length === 1 ? "m\u00eas" : "meses"}
                  </div>
                  <p className="text-sm font-semibold">
                    {firstPeriod && lastPeriod
                      ? `${formatReportPeriod(firstPeriod)} — ${formatReportPeriod(lastPeriod)}`
                      : "Sem per\u00edodos selecionados"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 lg:grid lg:w-full lg:grid-cols-[6rem_minmax(0,1fr)]">
                  <div className="w-24 shrink-0">
                    <ConsolidatedReportStatusBadge status={report.status} />
                  </div>
                  <div className="flex items-center gap-1 lg:justify-self-end">
                    <ActionButton asChild>
                      <Link
                        href={`/relatorios/consolidados/${report.id}${readOnlyDemo ? "/visualizar" : ""}`}
                        aria-label={`Abrir ${report.title}`}
                      >
                        <Eye aria-hidden="true" />
                      </Link>
                    </ActionButton>
                    {canDeleteReports ? (
                      <DeleteConsolidatedReportDialog
                        consolidatedReportId={report.id}
                        title={report.title}
                      />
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
  );
}
