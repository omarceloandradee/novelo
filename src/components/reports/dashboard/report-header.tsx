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
  const Title = embedded ? "h3" : "h1";
  return (
    <header className="purple-surface report-avoid-break overflow-hidden rounded-3xl bg-primary-container p-6 text-white shadow-elevated sm:p-8 lg:p-10">
      <div>
        <div className="flex items-center justify-between gap-4">
          <Brand sidebar className="scale-90 origin-left" />
          <ReportStatusBadge status={data.report.status} onDark />
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(22rem,0.62fr)] lg:items-end">
          <div>
            <div className="flex items-center gap-4 sm:gap-5">
              <ClientLogo
                name={data.client.name}
                url={data.client.logoUrl}
                className="size-18 rounded-full border-white/10 bg-white sm:size-22"
              />
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.16em] text-white/42">Cliente</p>
                <p className="mt-1 text-lg font-semibold text-white/92 sm:text-xl">{data.client.name}</p>
              </div>
            </div>
            <Title className="font-heading mt-9 max-w-3xl text-4xl font-bold leading-[1.02] tracking-[-0.06em] sm:text-5xl lg:text-6xl">
              Relatório mensal<br />de marketing
            </Title>
            <div className="mt-7 flex items-center gap-3">
              <span className="h-1.5 w-12 rounded-full bg-[var(--report-accent)]" aria-hidden="true" />
              <span className="text-sm font-medium text-white/55">{data.report.periodLabel}</span>
            </div>
          </div>

          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <div className="rounded-xl border border-white/10 bg-white/[0.08] p-5">
              <dt className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/38">
                <CalendarDays className="size-4" aria-hidden="true" />Período apresentado
              </dt>
              <dd className="mt-3 text-xl font-semibold">{data.report.periodLabel}</dd>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.08] p-5">
              <dt className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/38">
                <GitCompareArrows className="size-4" aria-hidden="true" />Referência comparativa
              </dt>
              <dd className="mt-3 text-base font-semibold">
                {data.report.previousReportExists ? data.report.previousPeriodLabel : "Primeiro período registrado"}
              </dd>
            </div>
          </dl>
        </div>
      </div>
    </header>
  );
}
