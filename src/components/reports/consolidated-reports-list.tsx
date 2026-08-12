import { CalendarRange, Eye, Files, Plus } from "lucide-react";
import Link from "next/link";

import { ClientLogo } from "@/components/clients/client-logo";
import { ConsolidatedReportStatusBadge } from "@/components/reports/consolidated-report-status";
import { IconBox } from "@/components/shared/product-ui";
import { Button } from "@/components/ui/button";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { formatReportDate, formatReportPeriod } from "@/lib/reports/format";
import type { ConsolidatedReportListItem } from "@/types/consolidated-report";

export function ConsolidatedReportsList({
  reports,
}: {
  reports: ConsolidatedReportListItem[];
}) {
  if (!reports.length) {
    return (
      <div className="flex flex-col items-center px-6 py-20 text-center">
        <IconBox icon={Files} tone="violet" className="size-14 rounded-2xl" />
        <h2 className="mt-5 text-xl font-semibold">{"Nenhum relat\u00f3rio consolidado criado."}</h2>
        <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
          {"Re\u00fana dois ou mais relat\u00f3rios mensais publicados em uma \u00fanica leitura."}
        </p>
        <Button asChild className="mt-6">
          <Link href="/relatorios/consolidados/novo"><Plus aria-hidden="true" />Novo consolidado</Link>
        </Button>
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
              className="interactive-row group rounded-2xl bg-muted/70 p-4 sm:p-5"
            >
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(16rem,1fr)_auto] lg:items-center">
                <div className="flex min-w-0 items-center gap-4">
                  {report.clientLogoPath ? (
                    <ClientLogo
                      name={report.clientName}
                      url={getClientLogoUrl(report.clientLogoPath)}
                      className="size-14 shrink-0 rounded-full bg-card"
                    />
                  ) : (
                    <div className="grid size-13 shrink-0 place-items-center rounded-xl bg-card text-primary shadow-surface dark:text-white">
                      <Files className="size-5" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="font-heading truncate font-semibold tracking-tight">{report.title}</h2>
                    <p className="mt-1 text-sm font-medium text-primary">{report.clientName}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Atualizado em {formatReportDate(report.updatedAt)}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-card p-4">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CalendarRange className="size-3.5" aria-hidden="true" />
                    {report.periodStarts.length} {report.periodStarts.length === 1 ? "m\u00eas" : "meses"}
                  </div>
                  <p className="mt-2 text-sm font-semibold">
                    {firstPeriod && lastPeriod
                      ? `${formatReportPeriod(firstPeriod)} — ${formatReportPeriod(lastPeriod)}`
                      : "Sem per\u00edodos selecionados"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1 lg:justify-end">
                  <ConsolidatedReportStatusBadge status={report.status} />
                  <Button variant="ghost" size="icon-sm" asChild>
                    <Link
                      href={`/relatorios/consolidados/${report.id}`}
                      aria-label={`Abrir ${report.title}`}
                    >
                      <Eye aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
