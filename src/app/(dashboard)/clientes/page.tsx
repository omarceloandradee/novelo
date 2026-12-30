import type { Metadata } from "next";

import { ClientLogoCleanupNotice } from "@/components/clients/client-logo-cleanup-notice";
import { ClientList } from "@/components/clients/client-list";
import { SuccessMessage } from "@/components/shared/success-message";
import { PageHeader } from "@/components/shared/page-header";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { getClientDeletionAdminState, getClients } from "@/lib/data/clients";
import type { ClientStatusFilter } from "@/lib/clients/search";
import { isCurrentDemoReadOnlySession } from "@/lib/demo/session";

export const metadata: Metadata = { title: "Clientes" };

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{
    status?: string | string[];
    q?: string | string[];
    clientStatus?: string | string[];
  }>;
}) {
  const [params, clients, deletionState, readOnlyDemo] = await Promise.all([
    searchParams,
    getClients(),
    getClientDeletionAdminState(),
    isCurrentDemoReadOnlySession(),
  ]);
  const statusMessage = typeof params.status === "string" ? params.status : undefined;
  const initialSearch = typeof params.q === "string" ? params.q : "";
  const initialStatus: ClientStatusFilter =
    params.clientStatus === "active" || params.clientStatus === "inactive"
      ? params.clientStatus
      : "all";
  const clientList = clients.map((client) => ({
    ...client,
    logoDisplayUrl: getClientLogoUrl(client.logo_url),
  }));

  return (
    <div className="space-y-7">
      <PageHeader
        title="Clientes"
        description="Gerencie sua carteira, identidades e configurações dos clientes."
      />

      {statusMessage === "deleted" ? (
        <SuccessMessage>Cliente excluído com sucesso.</SuccessMessage>
      ) : null}
      {deletionState.canDeleteClients ? (
        <ClientLogoCleanupNotice
          pendingCount={deletionState.pendingLogoCleanupJobs.length}
          lookupFailed={deletionState.pendingLogoCleanupLookupFailed}
        />
      ) : null}

      <ClientList
        clients={clientList}
        canDeleteClients={deletionState.canDeleteClients}
        readOnlyDemo={readOnlyDemo}
        initialSearch={initialSearch}
        initialStatus={initialStatus}
      />
    </div>
  );
}
