import type { Metadata } from "next";

import { ReportForm } from "@/components/reports/report-form";
import { PageHeader } from "@/components/shared/page-header";
import { getActiveClientOptions } from "@/lib/data/clients";
import { isCurrentDemoReadOnlySession } from "@/lib/demo/session";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Novo relatório",
};

export default async function NewReportPage() {
  if (await isCurrentDemoReadOnlySession()) redirect("/relatorios");
  const clients = await getActiveClientOptions();

  return (
    <div className="mx-auto max-w-[1120px] space-y-7">
      <PageHeader
        title="Novo relatório"
        description="Selecione o cliente e o mês para criar o snapshot do relatório."
        titleClassName="text-foreground"
      />
      <ReportForm clients={clients} />
    </div>
  );
}
