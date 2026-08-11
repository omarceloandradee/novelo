import { Eye, Globe2, Pencil, Plus, UsersRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { ClientLogo } from "@/components/clients/client-logo";
import { ClientStatus } from "@/components/clients/client-status";
import { DeleteClientDialog } from "@/components/clients/delete-client-dialog";
import { PageHeader } from "@/components/shared/page-header";
import { AppSurface, IconBox, ToolbarSurface } from "@/components/shared/product-ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { getClients } from "@/lib/data/clients";

export const metadata: Metadata = { title: "Clientes" };

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const [{ status }, clients] = await Promise.all([searchParams, getClients()]);

  return (
    <div className="space-y-7">
      <PageHeader
        title="Clientes"
        description="Gerencie sua carteira, identidades e configurações dos clientes."
      />

      {status === "archived" ? (
        <Alert className="border-emerald-200 bg-emerald-50 dark:border-emerald-400/25 dark:bg-emerald-400/10">
          <AlertDescription className="text-foreground">
            Cliente arquivado com sucesso.
          </AlertDescription>
        </Alert>
      ) : null}

      <AppSurface>
        <div className="p-6 sm:p-8">
          <ToolbarSurface className="bg-transparent p-0">
            <div className="flex items-center gap-4">
              <IconBox icon={UsersRound} tone="violet" />
              <div>
                <p className="font-heading text-lg font-semibold">Carteira de clientes</p>
                <p className="text-xs text-muted-foreground">
                  {clients.length} {clients.length === 1 ? "cliente cadastrado" : "clientes cadastrados"}
                </p>
              </div>
            </div>
            <Button asChild>
              <Link href="/clientes/novo">
                <Plus aria-hidden="true" />
                Novo cliente
              </Link>
            </Button>
          </ToolbarSurface>
        </div>

        {clients.length ? (
          <div className="border-t border-border/70 px-4 pb-4 pt-5 sm:px-6 sm:pb-6">
            <div className="font-heading hidden grid-cols-[minmax(0,1.5fr)_minmax(10rem,1fr)_9rem_7rem] gap-5 px-5 pb-3 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground lg:grid">
              <span>Cliente</span>
              <span>Configuração</span>
              <span className="text-center">Status</span>
              <span className="text-right">Ações</span>
            </div>
            <div className="space-y-3">
              {clients.map((client) => (
                <article
                  key={client.id}
                  className="group grid gap-4 rounded-2xl bg-primary-fixed p-4 text-on-primary-fixed shadow-surface transition-colors duration-200 hover:bg-primary-fixed/90 dark:hover:bg-primary-fixed-dim sm:p-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(10rem,1fr)_9rem_7rem] lg:items-center lg:gap-5"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <ClientLogo
                      name={client.name}
                      url={getClientLogoUrl(client.logo_url)}
                      className="size-14 shrink-0 rounded-full bg-card"
                    />
                    <div className="min-w-0">
                      <h2 className="font-heading truncate text-base font-semibold tracking-tight text-on-primary-fixed">{client.name}</h2>
                      {client.website ? (
                        <a
                          href={client.website}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-1 inline-flex max-w-full items-center gap-1.5 truncate text-xs text-muted-foreground transition-colors hover:text-primary"
                        >
                          <Globe2 className="size-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">{client.website}</span>
                        </a>
                      ) : (
                        <p className="mt-1 text-xs text-muted-foreground">Site não informado</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Badge variant="secondary" className="h-8 px-3">
                      {client.platform_count} {client.platform_count === 1 ? "plataforma" : "plataformas"}
                    </Badge>
                  </div>

                  <div className="lg:justify-self-center">
                    <ClientStatus isActive={client.is_active} />
                  </div>

                  <div className="flex flex-nowrap items-center gap-1 lg:justify-end">
                    <Button variant="ghost" size="icon-sm" asChild className="opacity-70 hover:opacity-100">
                      <Link href={`/clientes/${client.id}`} aria-label={`Visualizar ${client.name}`}>
                        <Eye aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button variant="ghost" size="icon-sm" asChild className="opacity-70 hover:opacity-100">
                      <Link href={`/clientes/${client.id}/editar`} aria-label={`Editar ${client.name}`}>
                        <Pencil aria-hidden="true" />
                      </Link>
                    </Button>
                    <DeleteClientDialog clientId={client.id} clientName={client.name} iconOnly />
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center px-6 py-20 text-center">
            <IconBox icon={UsersRound} tone="violet" className="size-14 rounded-2xl" />
            <h2 className="mt-5 text-xl font-semibold">Sua carteira começa aqui</h2>
            <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
              Cadastre o primeiro cliente e defina as plataformas utilizadas nos relatórios.
            </p>
            <Button asChild className="mt-6">
              <Link href="/clientes/novo">
                <Plus aria-hidden="true" />
                Novo cliente
              </Link>
            </Button>
          </div>
        )}
      </AppSurface>

    </div>
  );
}
