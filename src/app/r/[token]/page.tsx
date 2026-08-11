import { FileWarning } from "lucide-react";
import type { Metadata } from "next";

import { ReportDashboard } from "@/components/reports/dashboard/report-dashboard";
import { PrintReportButton } from "@/components/reports/print-report-button";
import { Brand } from "@/components/shared/brand";
import { getPublicReportDashboardData } from "@/lib/data/public-reports";

export const metadata: Metadata = {
  title: "Relatório Mensal de Marketing",
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: { index: false, follow: false, noimageindex: true },
  },
};

export const dynamic = "force-dynamic";

function UnavailableReport() {
  return (
    <main className="public-report-light grid min-h-dvh place-items-center bg-background px-6 py-12">
      <section className="w-full max-w-md rounded-2xl bg-card p-9 text-center shadow-elevated">
        <Brand className="mb-8 justify-center" />
        <span className="mx-auto grid size-14 place-items-center rounded-xl bg-muted text-muted-foreground">
          <FileWarning aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-xl font-semibold">Relatório indisponível</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Este link não está disponível ou não é mais válido.
        </p>
      </section>
    </main>
  );
}

export default async function PublicReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const dashboardData = await getPublicReportDashboardData(token);

  if (!dashboardData) return <UnavailableReport />;

  return (
    <main
      data-print="public-shell"
      className="public-report-light min-h-dvh bg-background p-4 sm:p-6 lg:p-8"
    >
      <div data-print="report-frame" className="mx-auto max-w-[78rem]">
        <div
          data-print="hide"
          className="mb-6 flex flex-col items-start justify-between gap-4 rounded-2xl bg-card px-5 py-4 text-foreground shadow-surface sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-4">
            <Brand compact />
            <div>
              <p className="font-heading font-semibold">Relatório mensal</p>
              <p className="text-sm text-muted-foreground">
                Na janela de impressão, escolha “Salvar como PDF”.
              </p>
            </div>
          </div>
          <PrintReportButton printPath={`/r/${token}/imprimir`} />
        </div>
        <ReportDashboard data={dashboardData} />
      </div>
    </main>
  );
}
