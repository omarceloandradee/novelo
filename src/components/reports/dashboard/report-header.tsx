import { CalendarDays, GitCompareArrows } from "lucide-react";

import { ClientLogo } from "@/components/clients/client-logo";
import { ReportStatusBadge } from "@/components/reports/report-status";
import { Brand } from "@/components/shared/brand";
import type { ReportDashboardData } from "@/types/report-dashboard";

export function ReportHeader({
  data,
  embedded = false,
}: {
  data: ReportDashboardData;
  embedded?: boolean;
}) {
  if (embedded) {
    return (
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h3 className="font-heading text-2xl font-bold tracking-tight">{data.report.periodLabel}</h3>
          {data.report.previousReportExists ? <p className="mt-1 text-sm text-muted-foreground">Comparação com {data.report.previousPeriodLabel}</p> : null}
        </div>
        <ReportStatusBadge status={data.report.status} />
      </header>
    );
  }
  return (
    <header className="report-avoid-break overflow-hidden rounded-3xl bg-brand-lime p-6 text-brand-black shadow-elevated sm:p-8 lg:p-10">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Brand compact />
          <ReportStatusBadge status={data.report.status} onBrandSurface />
        </div>

        <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(14rem,0.62fr)] lg:items-end">
          <div>
            <div className="flex items-center gap-4 sm:gap-5">
              <ClientLogo
                name={data.client.name}
                url={data.client.logoUrl}
                className="size-18 bg-white sm:size-22"
                framed
                accentColor="#000000"
              />
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-brand-black/75">Cliente</p>
                <p className="mt-1 text-lg font-semibold text-brand-black sm:text-xl">{data.client.name}</p>
              </div>
            </div>
            <h1 className="font-heading mt-5 max-w-3xl text-3xl font-bold leading-[1.02] tracking-[-0.06em] sm:text-4xl lg:text-5xl">
              Relatório mensal de marketing
            </h1>
          </div>

          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div className="rounded-2xl bg-brand-black p-4 text-white">
              <dt className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/80">
                <CalendarDays className="size-4 text-brand-lime" aria-hidden="true" />Período apresentado
              </dt>
              <dd className="mt-3 text-xl font-semibold">{data.report.periodLabel}</dd>
            </div>
            <div className="rounded-2xl bg-brand-black p-4 text-white">
              <dt className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/80">
                <GitCompareArrows className="size-4 text-brand-lime" aria-hidden="true" />Referência comparativa
              </dt>
              <dd className="mt-3 text-base font-semibold">
                {data.report.previousReportExists ? data.report.previousPeriodLabel : "Sem período comparativo"}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </header>
  );
}
