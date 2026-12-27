import {
  ChartNoAxesCombined,
  Clock3,
  FileCheck2,
  FilePlus2,
  ListChecks,
  Send,
  UsersRound,
} from "lucide-react";
import type { Metadata } from "next";

import { PageHeader } from "@/components/shared/page-header";
import { DashboardPeriodPicker } from "@/components/dashboard/dashboard-period-picker";
import { MonthlyReportsChart } from "@/components/dashboard/monthly-reports-chart";
import { AppSurface, IconBox } from "@/components/shared/product-ui";
import { getDashboardData } from "@/lib/data/dashboard";
import {
  compareDashboardPeriods,
  createDashboardPeriodDate,
  formatDashboardPeriod,
  getCurrentDashboardPeriod,
  parseDashboardPeriod,
} from "@/lib/dashboard/period-selection";

export const metadata: Metadata = { title: "Dashboard" };

const activityIcons = [FilePlus2, ListChecks, Send];

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    [key: string]: string | string[] | undefined;
    month?: string | string[];
    year?: string | string[];
  }>;
}) {
  const now = new Date();
  const selection = parseDashboardPeriod(await searchParams, now);
  const currentPeriod = getCurrentDashboardPeriod(now);
  const dashboard = await getDashboardData(createDashboardPeriodDate(selection));
  const { currentMonth } = dashboard;
  const periodRelation = compareDashboardPeriods(selection, currentPeriod);
  const selectedPeriodLabel = formatDashboardPeriod(selection);
  const periodStateLabel =
    periodRelation === 0
      ? "Mês atual"
      : periodRelation > 0
        ? "Período futuro"
        : "Período selecionado";

  return (
    <div className="space-y-8">
      <PageHeader
        title="Seu panorama mensal"
        description="Uma visão organizada da operação de relatórios da agência."
        action={
          <DashboardPeriodPicker
            key={`${selection.year}-${selection.month}`}
            selectedPeriod={selection}
            currentPeriod={currentPeriod}
          />
        }
      />

      <section
        aria-label={`Indicadores para ${selectedPeriodLabel}, por mês de referência`}
        className="grid gap-6 lg:grid-cols-12"
      >
        <div className="grid gap-6 lg:col-span-12 lg:grid-cols-12">
          <article className="relative min-h-[420px] overflow-hidden rounded-3xl bg-primary p-6 text-primary-foreground shadow-none lg:col-span-8 lg:p-8">
            <div className="relative flex min-h-[356px] flex-col">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-heading text-sm font-semibold text-on-primary">
                    Relatórios do mês
                  </p>
                  <p className="mt-1 text-xs text-primary-foreground/70">
                    Mês de referência: {selectedPeriodLabel}
                  </p>
                </div>
              </div>

              <div className="mt-7 grid flex-1 items-center gap-6 xl:grid-cols-[minmax(180px,0.75fr)_minmax(0,1.25fr)] lg:mt-8">
                <div className="min-w-0">
                  <p className="font-heading text-7xl font-bold tracking-[-0.065em] tabular-nums lg:text-[6rem]">
                    {currentMonth.totalReports}
                  </p>
                  <p className="mt-3 max-w-xs text-sm leading-6 text-primary-foreground/75">
                    {periodStateLabel}
                  </p>
                </div>
                <MonthlyReportsChart
                  months={dashboard.monthlyHistory}
                  selectedPeriodStart={currentMonth.periodStart}
                />
              </div>

              <div className="mt-8 grid gap-3 border-t border-primary-foreground/20 pt-6 sm:grid-cols-3">
                {[
                  ["Em preparação", currentMonth.drafts],
                  ["Concluídos", currentMonth.completed],
                  ["Taxa de conclusão", `${currentMonth.completionRate}%`],
                ].map(([label, value]) => (
                  <div key={label} className="px-1">
                    <p className="text-xs text-primary-foreground/70">{label}</p>
                    <p className="font-heading mt-1 text-2xl font-bold tabular-nums">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </article>

          <div className="grid gap-6 lg:col-span-4 lg:grid-rows-2">
            <AppSurface className="surface-inverse dashboard-secondary-kpi flex min-h-[198px] flex-col justify-between gap-5 rounded-3xl p-6">
              <div className="flex items-start justify-between">
                <IconBox icon={UsersRound} tone="lime" />
                <span className="text-xs font-medium text-muted-foreground">
                  Carteira
                </span>
              </div>
              <div>
                <p className="font-heading text-5xl font-bold tracking-[-0.055em] tabular-nums text-foreground">
                  {dashboard.activeClients}
                </p>
                <p className="mt-1 font-semibold">Clientes ativos</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Ativos no momento
                </p>
              </div>
            </AppSurface>

            <AppSurface className="surface-inverse dashboard-secondary-kpi flex min-h-[198px] flex-col justify-between gap-5 rounded-3xl p-6">
              <div className="flex items-start justify-between">
                <IconBox icon={Clock3} tone="lime" />
                <span className="text-xs font-medium text-muted-foreground">Atenção</span>
              </div>
              <div>
                <p className="font-heading text-5xl font-bold tracking-[-0.055em] tabular-nums text-foreground">
                  {currentMonth.drafts}
                </p>
                <p className="mt-1 font-semibold text-foreground">
                  Relatórios pendentes
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Aguardando finalização
                </p>
              </div>
            </AppSurface>
          </div>
        </div>

        <AppSurface className="min-h-[220px] rounded-3xl p-6 lg:col-span-4">
          <div className="flex items-center gap-3">
            <IconBox icon={FileCheck2} tone="lime" />
            <div>
              <p className="font-heading text-4xl font-bold tracking-tight tabular-nums">
                {currentMonth.published}
              </p>
              <p className="text-sm font-medium">Relatórios publicados</p>
            </div>
          </div>
          <div className="progress-track mt-7">
            <div
              className="progress-fill"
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
              <IconBox icon={ChartNoAxesCombined} tone="lime" />
              <div>
                <h2 className="font-heading font-semibold">Atividade dos relatórios</h2>
                <p className="text-xs text-muted-foreground">
                  Mês de referência selecionado; os status exibidos são os atuais.
                </p>
              </div>
            </div>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            {dashboard.activity.map((activity, index) => (
              <div key={activity.order} className="flex items-start gap-3 rounded-xl border border-black/15 bg-primary p-4 text-primary-foreground">
                <IconBox
                  icon={activityIcons[index]}
                  tone="dark"
                  className="bg-card text-card-foreground dark:bg-brand-black dark:text-brand-lime"
                />
                <div className="min-w-0">
                  <p className="font-heading text-sm font-semibold">{activity.label}</p>
                  <p className="mt-1 text-xs leading-5 text-primary-foreground/70">
                    {activity.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </AppSurface>
      </section>
    </div>
  );
}
