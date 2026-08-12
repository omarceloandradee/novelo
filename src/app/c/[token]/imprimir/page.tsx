import { FileWarning } from "lucide-react";
import type { Metadata } from "next";

import { ConsolidatedReportPrintLayout } from "@/components/reports/print/consolidated-report-print-layout";
import { PrintOnReady } from "@/components/reports/print/print-on-ready";
import { Brand } from "@/components/shared/brand";
import { getPublicConsolidatedPublishedPayload } from "@/lib/data/public-consolidated-reports";

export const metadata: Metadata = {
  title: "Imprimir relatório consolidado",
  robots: { index: false, follow: false, nocache: true },
};

export const dynamic = "force-dynamic";

function UnavailableReport() {
  return (
    <main className="public-report-light grid min-h-dvh place-items-center bg-background px-6 py-12">
      <section className="w-full max-w-md rounded-2xl bg-card p-9 text-center shadow-elevated">
        <Brand className="mb-8 justify-center" />
        <FileWarning className="mx-auto size-10 text-muted-foreground" aria-hidden="true" />
        <h1 className="mt-5 text-xl font-semibold">Relatório indisponível</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Este link não está disponível ou não é mais válido.
        </p>
      </section>
    </main>
  );
}

export default async function PublicConsolidatedPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ preview?: string; returnTo?: string }>;
}) {
  const [{ token }, { preview, returnTo }] = await Promise.all([params, searchParams]);
  const payload = await getPublicConsolidatedPublishedPayload(token);

  if (!payload) return <UnavailableReport />;

  return (
    <main className="print-route public-report-light">
      <ConsolidatedReportPrintLayout payload={payload} />
      {preview !== "1" ? <PrintOnReady returnTo={returnTo} /> : null}
    </main>
  );
}
