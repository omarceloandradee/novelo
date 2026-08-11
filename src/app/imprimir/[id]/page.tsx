import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PrintOnReady } from "@/components/reports/print/print-on-ready";
import { ReportPrintLayout } from "@/components/reports/print/report-print-layout";
import { getReportDashboardData } from "@/lib/data/reports";
import { uuidSchema } from "@/lib/validations/client";

export const metadata: Metadata = {
  title: "Imprimir relat\u00f3rio",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function PrintReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ preview?: string; returnTo?: string }>;
}) {
  const [{ id }, { preview, returnTo }] = await Promise.all([params, searchParams]);
  if (!uuidSchema.safeParse(id).success) notFound();

  const dashboardData = await getReportDashboardData(id);
  if (!dashboardData) notFound();

  return (
    <main className="print-route public-report-light">
      <ReportPrintLayout data={dashboardData} />
      {preview !== "1" ? <PrintOnReady returnTo={returnTo} /> : null}
    </main>
  );
}
