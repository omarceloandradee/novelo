import { FileWarning } from "lucide-react";
import type { Metadata } from "next";

import { ConsolidatedPublishedReportView } from "@/components/reports/consolidated-published-report-view";
import { PrintReportButton } from "@/components/reports/print-report-button";
import { Brand } from "@/components/shared/brand";
import { getPublicConsolidatedPublishedPayload } from "@/lib/data/public-consolidated-reports";

export const metadata: Metadata = {
  title: "Relatório Consolidado de Marketing",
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

export default async function PublicConsolidatedReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const payload = await getPublicConsolidatedPublishedPayload(token);

  if (!payload) return <UnavailableReport />;

  return (
    <main className="public-report-light min-h-dvh bg-background p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-[78rem] space-y-7 pb-10">
        <div
          data-print="hide"
          className="flex flex-col items-start justify-between gap-4 rounded-2xl bg-card px-5 py-4 text-foreground shadow-surface sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-4">
            <Brand compact />
            <div>
              <p className="font-heading font-semibold">Relatório consolidado</p>
              <p className="text-sm text-muted-foreground">
                Na janela de impressão, escolha “Salvar como PDF”.
              </p>
            </div>
          </div>
          <PrintReportButton printPath={`/c/${token}/imprimir`} />
        </div>
        <ConsolidatedPublishedReportView payload={payload} titleAs="h1" />
      </div>
    </main>
  );
}
