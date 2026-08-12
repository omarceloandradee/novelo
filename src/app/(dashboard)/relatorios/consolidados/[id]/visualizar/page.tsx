import { ArrowLeft, CalendarRange } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ClientLogo } from "@/components/clients/client-logo";
import { ConsolidatedPublishedReportView } from "@/components/reports/consolidated-published-report-view";
import { ReportDashboard } from "@/components/reports/dashboard/report-dashboard";
import { PageHeader } from "@/components/shared/page-header";
import { AppSurface, IconBox } from "@/components/shared/product-ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  getConsolidatedPreviewData,
  getConsolidatedReport,
} from "@/lib/data/consolidated-reports";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { createConsolidatedAnchorPrefix } from "@/lib/consolidated-reports/model";
import { formatReportPeriod } from "@/lib/reports/format";
import { uuidSchema } from "@/lib/validations/client";
import { parseConsolidatedPublishedPayload } from "@/lib/validations/consolidated-published-payload";

export const metadata: Metadata = { title: "Visualizar consolidado" };

export default async function ConsolidatedReportPreviewPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();

  const consolidated = await getConsolidatedReport(id);
  if (!consolidated) notFound();

  const returnLabel = consolidated.status === "published"
    ? "Voltar ao publicado"
    : "Voltar ao rascunho";

  if (consolidated.status === "published") {
    const payload = parseConsolidatedPublishedPayload(
      consolidated.published_payload,
    );

    return (
      <div className="space-y-7 pb-10">
        <PageHeader
          title="Relatório consolidado"
          description="Visualização do snapshot congelado que será exibido no link público."
          action={
            <Button variant="outline" asChild>
              <Link href={`/relatorios/consolidados/${consolidated.id}`}>
                <ArrowLeft aria-hidden="true" />{returnLabel}
              </Link>
            </Button>
          }
        />

        {payload ? (
          <ConsolidatedPublishedReportView payload={payload} />
        ) : (
          <Alert variant="destructive">
            <AlertDescription>
              Não foi possível carregar o snapshot publicado.
            </AlertDescription>
          </Alert>
        )}
      </div>
    );
  }

  const preview = await getConsolidatedPreviewData(id);
  if (!preview) notFound();

  const { reports } = preview;
  const periods = reports.map((report) => report.period.periodStart);
  const firstPeriod = periods[0];
  const lastPeriod = periods.at(-1);

  return (
    <div className="space-y-7 pb-10">
      <PageHeader
        title="Relatório consolidado"
        description="Visualização dinâmica da composição atual. Nenhum link público ou snapshot é gerado nesta etapa."
        action={
          <Button variant="outline" asChild>
            <Link href={`/relatorios/consolidados/${consolidated.id}`}>
              <ArrowLeft aria-hidden="true" />{returnLabel}
            </Link>
          </Button>
        }
      />

      {reports.length < 2 ? (
        <Alert variant="destructive">
          <AlertDescription>
            Este consolidado precisa de pelo menos dois relatórios mensais para ser visualizado.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          <AppSurface className="overflow-hidden">
            <div className="purple-surface grid gap-6 bg-primary-container p-6 text-white sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center">
              <ClientLogo
                name={consolidated.client_name_snapshot}
                url={getClientLogoUrl(consolidated.client_logo_url_snapshot)}
                className="size-20 border-white/15 bg-white"
              />
              <div>
                <p className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-white/55">Novelo</p>
                <h2 className="font-heading mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
                  {consolidated.title}
                </h2>
                <p className="mt-2 text-lg text-white/75">{consolidated.client_name_snapshot}</p>
                <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-white/70">
                  <CalendarRange className="size-4" aria-hidden="true" />
                  {firstPeriod && lastPeriod
                    ? `${formatReportPeriod(firstPeriod)} a ${formatReportPeriod(lastPeriod)}`
                    : "Sem períodos selecionados"}
                </div>
                <p className="mt-3 text-sm leading-6 text-white/60">
                  {periods.map((period) => formatReportPeriod(period)).join(" · ")}
                </p>
              </div>
            </div>
          </AppSurface>

          <nav
            className="sticky top-4 z-20 mx-auto max-w-fit rounded-full bg-card/95 p-1.5 shadow-elevated backdrop-blur-xl"
            aria-label="Navegação pelos meses do consolidado"
          >
            <div className="flex max-w-[calc(100vw-3rem)] gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <a className="shrink-0 rounded-full bg-primary px-3 py-2 text-[13px] font-semibold text-white" href="#visao-geral-consolidada">
                Visão geral
              </a>
              {reports.map(({ period }, index) => {
                const prefix = createConsolidatedAnchorPrefix(period.periodStart, index);
                return (
                  <a
                    key={period.id}
                    className="shrink-0 rounded-full px-3 py-2 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-primary"
                    href={`#${prefix}-periodo`}
                  >
                    {formatReportPeriod(period.periodStart)}
                  </a>
                );
              })}
            </div>
          </nav>

          <section id="visao-geral-consolidada" className="scroll-mt-28">
            <AppSurface>
              <div className="flex items-center gap-3 p-6 sm:p-8">
                <IconBox icon={CalendarRange} tone="violet" />
                <div>
                  <h2 className="font-heading text-xl font-semibold">Meses incluídos</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {periods.map((period) => formatReportPeriod(period)).join(" · ")}
                  </p>
                </div>
              </div>
            </AppSurface>
          </section>

          <div className="space-y-12">
            {reports.map(({ period, dashboardData }, index) => {
              const prefix = createConsolidatedAnchorPrefix(period.periodStart, index);
              return (
                <section key={period.id} id={`${prefix}-periodo`} className="scroll-mt-28 space-y-6">
                  <div>
                    <p className="font-heading text-xs font-bold uppercase tracking-[0.08em] text-primary">Período</p>
                    <h2 className="font-heading mt-1 text-3xl font-semibold tracking-tight">
                      {formatReportPeriod(period.periodStart)}
                    </h2>
                  </div>
                  <ReportDashboard data={dashboardData} embedded idPrefix={prefix} />
                </section>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
