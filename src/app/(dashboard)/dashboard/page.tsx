import {
  CalendarDays,
  ChartNoAxesCombined,
  CircleDashed,
  FileCheck2,
  UsersRound,
} from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { AppSurface, IconBox } from "@/components/shared/product-ui";
import { getDashboardData } from "@/lib/data/dashboard";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const dashboard = await getDashboardData();
  const { currentMonth } = dashboard;
  const highestHistoryValue = Math.max(
    ...dashboard.monthlyHistory.map((month) => month.totalReports),
  );
  const hasMonthlyHistory = highestHistoryValue > 0;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Seu panorama mensal"
        description="Uma visão organizada da operação de relatórios da agência."
        action={
          <div className="flex h-10 items-center gap-2 rounded-lg bg-card px-4 text-sm font-semibold text-foreground shadow-surface">
            <CalendarDays className="size-4 text-primary dark:text-white" aria-hidden="true" />
            Mês atual
          </div>
        }
      />

      <section
        aria-label="Indicadores gerais do mês atual"
        className="grid gap-6 lg:grid-cols-12"
      >
        <div className="grid gap-6 lg:col-span-12 lg:grid-cols-12">
          <article className="purple-surface relative min-h-[420px] overflow-hidden rounded-3xl bg-primary-container p-6 text-on-primary shadow-elevated lg:col-span-8 lg:p-8">
            <div
              aria-hidden="true"
              className="absolute -right-28 -top-28 size-80 rounded-full bg-primary-fixed/10"
            />
            <div className="relative flex min-h-[356px] flex-col">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-heading text-sm font-semibold text-on-primary">
                    Relatórios do mês
                  </p>
                  <p className="mt-1 text-xs text-on-primary-container/65">
                    Acompanhamento do ciclo atual
                  </p>
                </div>
              </div>

              <div className="mt-10 flex flex-1 flex-wrap items-end justify-between gap-8">
                <div>
                  <p className="font-heading text-7xl font-bold tracking-[-0.065em] tabular-nums lg:text-[6rem]">
                    {currentMonth.totalReports}
                  </p>
                  <p className="mt-3 max-w-xs text-sm leading-6 text-on-primary-container/70">
                    Período atual
                  </p>
                </div>
                {hasMonthlyHistory ? (
                  <div
                    className="flex h-40 items-end gap-2.5"
                    aria-label="Histórico de relatórios dos últimos oito meses"
                  >
                    {dashboard.monthlyHistory.map((month, index) => (
                      <span
                        key={month.periodStart}
                        title={`${month.periodStart}: ${month.totalReports} relatórios`}
                        className="w-3 rounded-t-md bg-on-primary-container/65"
                        style={{
                          height: `${Math.max(
                            24,
                            (month.totalReports / highestHistoryValue) * 120,
                          )}px`,
                          opacity: 0.55 + index / 18,
                        }}
                      />
                    ))}
                  </div>
                ) : (
                  <p className="max-w-40 text-sm leading-6 text-on-primary-container/70">
                    Sem relatórios nos últimos 8 meses
                  </p>
                )}
              </div>

              <div className="mt-8 grid gap-3 border-t border-primary-fixed/15 pt-6 sm:grid-cols-3">
                {[
                  ["Em preparação", currentMonth.drafts],
                  ["Concluídos", currentMonth.completed],
                  ["Taxa de conclusão", `${currentMonth.completionRate}%`],
                ].map(([label, value]) => (
                  <div key={label} className="px-1">
                    <p className="text-xs text-on-primary-container/65">{label}</p>
                    <p className="font-heading mt-1 text-2xl font-bold tabular-nums">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </article>

          <div className="grid gap-6 lg:col-span-4 lg:grid-rows-2">
            <AppSurface className="flex min-h-[198px] flex-col justify-between rounded-3xl p-6">
              <div className="flex items-start justify-between">
                <IconBox icon={UsersRound} tone="violet" />
                <span className="text-xs font-medium text-muted-foreground">
                  Carteira
                </span>
              </div>
              <div>
                <p className="font-heading text-5xl font-bold tracking-[-0.055em] tabular-nums text-primary">
                  {dashboard.activeClients}
                </p>
                <p className="mt-1 font-semibold">Clientes ativos</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Carteira acompanhada
                </p>
              </div>
            </AppSurface>

            <AppSurface className="flex min-h-[198px] flex-col justify-between rounded-3xl bg-primary-fixed p-6">
              <div className="flex items-start justify-between">
                <IconBox icon={CircleDashed} tone="dark" />
                <span className="text-xs font-medium text-primary/70">Atenção</span>
              </div>
              <div>
                <p className="font-heading text-5xl font-bold tracking-[-0.055em] tabular-nums text-primary">
                  {currentMonth.drafts}
                </p>
                <p className="mt-1 font-semibold text-on-primary-fixed">
                  Relatórios pendentes
                </p>
                <p className="mt-1 text-xs text-on-primary-fixed/65">
                  Aguardando finalização
                </p>
              </div>
            </AppSurface>
          </div>
        </div>

        <AppSurface className="min-h-[220px] rounded-3xl p-6 lg:col-span-4">
          <div className="flex items-center gap-3">
            <IconBox icon={FileCheck2} tone="positive" />
            <div>
              <p className="font-heading text-4xl font-bold tracking-tight tabular-nums">
                {currentMonth.published}
              </p>
              <p className="text-sm font-medium">Relatórios publicados</p>
            </div>
          </div>
          <div className="mt-7 h-2 overflow-hidden rounded-full bg-surface-container-low">
            <div
              className="h-full rounded-full bg-primary-fixed-dim dark:bg-primary/70"
              style={{
                width: `${currentMonth.totalReports > 0 ? (currentMonth.published / currentMonth.totalReports) * 100 : 0}%`,
              }}
            />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Disponíveis para consulta
          </p>
        </AppSurface>

        <AppSurface className="min-h-[220px] rounded-3xl p-6 lg:col-span-8">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <IconBox icon={ChartNoAxesCombined} />
              <div>
                <h2 className="font-heading font-semibold">Atividade dos relatórios</h2>
                <p className="text-xs text-muted-foreground">
                  Acompanhamento do ciclo atual
                </p>
              </div>
            </div>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {dashboard.activity.map((activity) => (
              <div key={activity.order} className="rounded-xl bg-primary-fixed p-5">
                <div className="flex items-center justify-between">
                  <CircleDashed className="size-5 text-primary/70 dark:text-white/70" aria-hidden="true" />
                  <span className="font-heading text-xs font-bold tabular-nums text-muted-foreground">
                    {activity.order}
                  </span>
                </div>
                <p className="font-heading mt-5 text-sm font-semibold">{activity.label}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {activity.description}
                </p>
              </div>
            ))}
          </div>
        </AppSurface>
      </section>
    </div>
  );
}
