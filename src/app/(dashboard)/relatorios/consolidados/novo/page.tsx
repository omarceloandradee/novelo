import { ArrowLeft, Files } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ConsolidatedClientSelector } from "@/components/reports/consolidated-client-selector";
import { ConsolidatedReportForm } from "@/components/reports/consolidated-report-form";
import { PageHeader } from "@/components/shared/page-header";
import { AppSurface, IconBox } from "@/components/shared/product-ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { getActiveClientOptions } from "@/lib/data/clients";
import { getAvailablePublishedReports } from "@/lib/data/consolidated-reports";
import { isCurrentDemoReadOnlySession } from "@/lib/demo/session";
import { redirect } from "next/navigation";
import { uuidSchema } from "@/lib/validations/client";

export const metadata: Metadata = { title: "Novo consolidado" };

export default async function NewConsolidatedReportPage({
  searchParams,
}: {
  searchParams: Promise<{ clientId?: string }>;
}) {
  if (await isCurrentDemoReadOnlySession()) redirect("/relatorios?tipo=consolidados");
  const { clientId } = await searchParams;
  const clients = await getActiveClientOptions();
  const selectedClient = uuidSchema.safeParse(clientId).success
    ? clients.find((client) => client.id === clientId)
    : undefined;
  const availableReports = selectedClient
    ? await getAvailablePublishedReports(selectedClient.id)
    : [];

  return (
    <div className="space-y-7">
      <PageHeader
        title="Novo consolidado"
        description="Reúna períodos mensais já publicados em uma única composição privada."
        action={
          <Button variant="outline" asChild>
            <Link href="/relatorios?tipo=consolidados">
              <ArrowLeft aria-hidden="true" />Voltar
            </Link>
          </Button>
        }
      />

      <AppSurface>
        <div className="grid gap-5 p-6 sm:p-8 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center">
          <IconBox icon={Files} tone="lime" size="lg" />
          <div className="max-w-xl space-y-4">
            <div>
              <h2 className="font-heading text-xl font-semibold tracking-tight">
                Selecione o cliente
              </h2>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                Apenas clientes ativos e relatórios mensais publicados podem compor um consolidado.
              </p>
            </div>
            {clients.length ? (
              <ConsolidatedClientSelector clients={clients} value={selectedClient?.id} />
            ) : (
              <Alert>
                <AlertDescription>
                  Não há clientes ativos disponíveis para criar um consolidado.
                </AlertDescription>
              </Alert>
            )}
          </div>
        </div>
      </AppSurface>

      {selectedClient ? (
        availableReports.length < 2 ? (
          <Alert>
            <AlertDescription>
              Este cliente ainda não possui relatórios publicados suficientes para criar um consolidado.
            </AlertDescription>
          </Alert>
        ) : (
          <ConsolidatedReportForm
            client={selectedClient}
            reports={availableReports}
          />
        )
      ) : null}
    </div>
  );
}
