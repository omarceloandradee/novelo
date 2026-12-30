"use client";

import { useEffect, useMemo, useState } from "react";
import { Eye, FilterX, Globe2, Pencil, Plus, Search, UsersRound } from "lucide-react";
import Link from "next/link";

import { ClientLogo } from "@/components/clients/client-logo";
import { ClientStatus } from "@/components/clients/client-status";
import { PermanentDeleteClientDialog } from "@/components/clients/permanent-delete-client-dialog";
import { ActionButton } from "@/components/shared/action-button";
import { AppSurface, IconBox, ToolbarSurface } from "@/components/shared/product-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { filterClientList, type ClientStatusFilter } from "@/lib/clients/search";
import type { ClientListItem } from "@/types/client";

type ClientListEntry = ClientListItem & { logoDisplayUrl: string | null };

type ClientListProps = {
  clients: ClientListEntry[];
  canDeleteClients: boolean;
  readOnlyDemo?: boolean;
  initialSearch: string;
  initialStatus: ClientStatusFilter;
};

function updateClientListUrl(search: string, status: ClientStatusFilter) {
  const url = new URL(window.location.href);
  const searchValue = search.trim();

  if (searchValue) url.searchParams.set("q", search);
  else url.searchParams.delete("q");

  if (status === "all") url.searchParams.delete("clientStatus");
  else url.searchParams.set("clientStatus", status);

  window.history.replaceState(
    null,
    "",
    `${url.pathname}${url.search}${url.hash}`,
  );
}

function parseStatusFilter(value: string | null): ClientStatusFilter {
  return value === "active" || value === "inactive" ? value : "all";
}

export function ClientList({
  clients,
  canDeleteClients,
  readOnlyDemo = false,
  initialSearch,
  initialStatus,
}: ClientListProps) {
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState<ClientStatusFilter>(initialStatus);
  const filteredClients = useMemo(
    () => filterClientList(clients, search, status),
    [clients, search, status],
  );
  const hasFilters = Boolean(search.trim()) || status !== "all";

  useEffect(() => {
    function syncFromBrowserHistory() {
      const params = new URLSearchParams(window.location.search);
      setSearch(params.get("q") ?? "");
      setStatus(parseStatusFilter(params.get("clientStatus")));
    }

    window.addEventListener("popstate", syncFromBrowserHistory);
    return () => window.removeEventListener("popstate", syncFromBrowserHistory);
  }, []);

  function changeSearch(value: string) {
    setSearch(value);
    updateClientListUrl(value, status);
  }

  function changeStatus(value: string) {
    const nextStatus = parseStatusFilter(value);
    setStatus(nextStatus);
    updateClientListUrl(search, nextStatus);
  }

  function clearFilters() {
    setSearch("");
    setStatus("all");
    updateClientListUrl("", "all");
  }

  return (
    <AppSurface>
      <div className="p-6 sm:p-8">
        <ToolbarSurface className="bg-transparent p-0">
          <div className="flex items-center gap-4">
            <IconBox icon={UsersRound} tone="lime" />
            <div>
              <p className="font-heading text-lg font-semibold">Carteira de clientes</p>
              <p className="text-xs text-muted-foreground" aria-live="polite">
                {clients.length} {clients.length === 1 ? "cliente cadastrado" : "clientes cadastrados"}
                {hasFilters ? ` · ${filteredClients.length} ${filteredClients.length === 1 ? "resultado" : "resultados"}` : ""}
              </p>
            </div>
          </div>
          {!readOnlyDemo ? (
            <Button asChild>
              <Link href="/clientes/novo">
                <Plus aria-hidden="true" />
                Novo cliente
              </Link>
            </Button>
          ) : null}
        </ToolbarSurface>

        <div className="mt-6 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,0.7fr)_auto] sm:items-end">
          <div className="space-y-3">
            <Label htmlFor="clients-search-filter">Buscar cliente</Label>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="clients-search-filter"
                type="search"
                placeholder="Buscar pelo nome..."
                value={search}
                onChange={(event) => changeSearch(event.target.value)}
                className="pl-9"
              />
            </div>
          </div>

          <div className="space-y-3">
            <Label htmlFor="clients-status-filter">Status</Label>
            <Select value={status} onValueChange={changeStatus}>
              <SelectTrigger id="clients-status-filter" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os status</SelectItem>
                <SelectItem value="active">Ativos</SelectItem>
                <SelectItem value="inactive">Inativos</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Button
            type="button"
            variant="outline"
            disabled={!hasFilters}
            onClick={clearFilters}
          >
            <FilterX aria-hidden="true" />
            Limpar
          </Button>
        </div>
      </div>

      {clients.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-20 text-center">
          <IconBox icon={UsersRound} tone="lime" className="size-14 rounded-full" />
          <h2 className="mt-5 text-xl font-semibold">Sua carteira começa aqui</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Cadastre o primeiro cliente e defina as plataformas utilizadas nos relatórios.
          </p>
          {!readOnlyDemo ? (
            <Button asChild className="mt-6">
              <Link href="/clientes/novo">
                <Plus aria-hidden="true" />
                Novo cliente
              </Link>
            </Button>
          ) : null}
        </div>
      ) : filteredClients.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-20 text-center">
          <IconBox icon={UsersRound} tone="lime" className="size-14 rounded-full" />
          <h2 className="mt-5 text-xl font-semibold">Nenhum cliente encontrado</h2>
          <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Ajuste ou limpe os filtros para consultar outros clientes.
          </p>
          <Button type="button" variant="outline" className="mt-6" onClick={clearFilters}>
            Limpar filtros
          </Button>
        </div>
      ) : (
        <div className="border-t border-border/70 px-4 pb-4 pt-5 sm:px-6 sm:pb-6">
          <div className="font-heading hidden grid-cols-[minmax(0,1.5fr)_minmax(10rem,1fr)_9rem_7rem] gap-5 px-5 pb-3 text-xs font-bold uppercase tracking-[0.08em] text-muted-foreground lg:grid">
            <span>Cliente</span>
            <span>Configuração</span>
            <span className="text-center">Status</span>
            <span className="text-right">Ações</span>
          </div>
          <div className="space-y-3">
            {filteredClients.map((client) => (
              <article
                key={client.id}
                className="group grid gap-4 rounded-2xl bg-card p-4 text-card-foreground shadow-none transition-colors duration-200 hover:bg-surface-soft sm:p-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(10rem,1fr)_9rem_7rem] lg:items-center lg:gap-5"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <ClientLogo
                    name={client.name}
                    url={client.logoDisplayUrl}
                    className="size-14"
                    framed
                  />
                  <div className="min-w-0">
                    <h2 className="font-heading truncate text-base font-semibold tracking-tight text-card-foreground">
                      {client.name}
                    </h2>
                    {client.website ? (
                      <a
                        href={client.website}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-1 inline-flex max-w-full items-center gap-1.5 truncate text-xs text-muted-foreground transition-colors hover:text-foreground"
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
                  <Badge variant="secondary" className="h-6 px-2.5 font-medium tabular-nums">
                    {client.platform_count} {client.platform_count === 1 ? "plataforma" : "plataformas"}
                  </Badge>
                </div>

                <div className="lg:justify-self-center">
                  <ClientStatus isActive={client.is_active} />
                </div>

                <div className="flex flex-nowrap items-center gap-1 lg:justify-end">
                  <ActionButton asChild>
                    <Link href={`/clientes/${client.id}`} aria-label={`Visualizar ${client.name}`}>
                      <Eye aria-hidden="true" />
                    </Link>
                  </ActionButton>
                  {!readOnlyDemo ? (
                    <ActionButton asChild>
                      <Link href={`/clientes/${client.id}/editar`} aria-label={`Editar ${client.name}`}>
                        <Pencil aria-hidden="true" />
                      </Link>
                    </ActionButton>
                  ) : null}
                  {!readOnlyDemo && canDeleteClients ? (
                    <PermanentDeleteClientDialog clientId={client.id} clientName={client.name} />
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </AppSurface>
  );
}
