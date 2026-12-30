import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";

import { ClientBreadcrumbs } from "@/components/clients/client-breadcrumbs";
import { ClientForm } from "@/components/clients/client-form";
import { PageHeader } from "@/components/shared/page-header";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { getClient, getPlatforms } from "@/lib/data/clients";
import { isCurrentDemoReadOnlySession } from "@/lib/demo/session";
import { uuidSchema } from "@/lib/validations/client";

export const metadata: Metadata = {
  title: "Editar cliente",
};

export default async function EditClientPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (await isCurrentDemoReadOnlySession()) redirect("/clientes");
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) notFound();

  const [client, platforms] = await Promise.all([getClient(id), getPlatforms()]);
  if (!client) notFound();

  return (
    <div className="mx-auto max-w-[1120px] space-y-7">
      <ClientBreadcrumbs
        clientId={client.id}
        clientName={client.name}
        current="edit"
      />
      <PageHeader
        title={`Editar ${client.name}`}
        description="Atualize os dados e sincronize as plataformas utilizadas pelo cliente."
      />
      <ClientForm
        client={client}
        platforms={platforms}
        selectedPlatformIds={client.platforms.map((platform) => platform.id)}
        initialLogoUrl={getClientLogoUrl(client.logo_url)}
      />
    </div>
  );
}
