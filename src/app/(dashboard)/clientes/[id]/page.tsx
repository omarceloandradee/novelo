import {
  ArrowDown,
  ArrowLeft,
  ExternalLink,
  Gauge,
  Layers3,
  Pencil,
  UsersRound,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ClientBreadcrumbs } from "@/components/clients/client-breadcrumbs";
import { ClientLogo } from "@/components/clients/client-logo";
import { ClientMetricsManager } from "@/components/clients/client-metrics-manager";
import { SuccessMessage } from "@/components/shared/success-message";
import { ClientStatus } from "@/components/clients/client-status";
import { LeadSourcesManager } from "@/components/clients/lead-sources-manager";
import { PageHeader } from "@/components/shared/page-header";
import { PlatformIcon } from "@/components/shared/platform-icon";
import { AppSurface, IconBox } from "@/components/shared/product-ui";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { getClient, getClientMetricGroups } from "@/lib/data/clients";
import { isCurrentDemoReadOnlySession } from "@/lib/demo/session";
import { uuidSchema } from "@/lib/validations/client";

export const metadata: Metadata = { title: "Detalhes do cliente" };

export default async function ClientDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ status?: string }>;
}) {
  const [{ id }, { status }] = await Promise.all([params, searchParams]);
  if (!uuidSchema.safeParse(id).success) notFound();

  const [client, metricGroups, readOnlyDemo] = await Promise.all([
    getClient(id),
    getClientMetricGroups(id),
    isCurrentDemoReadOnlySession(),
  ]);
  if (!client) notFound();

  return (
    <div className="space-y-7">
      <ClientBreadcrumbs clientId={client.id} clientName={client.name} current="details" />
      <div className="space-y-2">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <PageHeader
            title={client.name}
            description="Identidade, canais e estrutura de medição deste cliente."
          />
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" asChild>
              <Link href="/clientes"><ArrowLeft aria-hidden="true" />Voltar</Link>
            </Button>
            {!readOnlyDemo ? (
              <Button asChild>
                <Link href={`/clientes/${client.id}/editar`}><Pencil aria-hidden="true" />Editar cliente</Link>
              </Button>
            ) : null}
          </div>
        </div>

        {status === "created" || status === "updated" ? (
          <SuccessMessage>
            Cliente {status === "created" ? "criado" : "atualizado"} com sucesso.
          </SuccessMessage>
        ) : null}
      </div>

      <section className="grid gap-4 overflow-hidden rounded-3xl bg-brand-lime p-6 text-brand-black shadow-elevated lg:grid-cols-12 lg:p-10">
        <article className="relative p-0 lg:col-span-5">
          <div className="relative flex h-full min-h-72 flex-col justify-between">
            <div className="flex items-start justify-between gap-4">
              <ClientLogo
                name={client.name}
                url={getClientLogoUrl(client.logo_url)}
                className="size-20 sm:size-24"
                framed
                accentColor="#000000"
              />
              <div>
                <ClientStatus isActive={client.is_active} onBrandSurface />
              </div>
            </div>
            <div className="mt-10">
              <p className="font-heading text-xs font-bold uppercase tracking-[0.1em] text-brand-black/65">
                Identidade principal
              </p>
              <h2 className="font-heading mt-2 text-3xl font-bold tracking-[-0.045em] text-brand-black sm:text-4xl">
                {client.name}
              </h2>
              <p className="mt-2 text-sm text-brand-black/70">/{client.slug}</p>
            </div>
          </div>
        </article>

        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
          <AppSurface className="border border-white/10 bg-brand-black p-5 text-white shadow-none">
            <IconBox icon={Gauge} tone="lime" />
            <p className="mt-7 text-[11px] font-bold uppercase tracking-[0.08em] text-white/70">Plataformas</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-white tabular-nums">
              {client.platforms.length}
            </p>
          </AppSurface>

          <AppSurface className="border border-white/10 bg-brand-black p-5 text-white shadow-none">
            <IconBox icon={UsersRound} tone="lime" />
            <p className="mt-7 text-[11px] font-bold uppercase tracking-[0.08em] text-white/70">Origens de Leads</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-white tabular-nums">
              {client.lead_sources.length}
            </p>
          </AppSurface>

          <AppSurface className="border border-white/10 bg-brand-black p-5 text-white shadow-none sm:col-span-2">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-white/70">Site do cliente</p>
              {client.website ? (
                <a
                  href={client.website}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex max-w-full items-center gap-2 break-all font-semibold text-white underline-offset-4 hover:text-white/75 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
                >
                  {client.website}<ExternalLink className="size-4 shrink-0" aria-hidden="true" />
                </a>
              ) : (
                <p className="mt-2 font-semibold text-white/75">Não informado</p>
              )}
            </div>
          </AppSurface>
        </div>
      </section>

      <AppSurface className="p-0">
        <div className="flex flex-col gap-4 border-b border-border/80 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="flex items-center gap-3">
            <IconBox icon={Layers3} tone="lime" />
            <div>
              <p className="font-semibold">Canais configurados</p>
              <p className="text-xs text-muted-foreground">Acesse rapidamente a configuração de cada plataforma</p>
            </div>
          </div>
          <Badge variant="secondary" className="h-7 px-3">
            {client.platforms.length} {client.platforms.length === 1 ? "canal" : "canais"}
          </Badge>
        </div>
        {client.platforms.length ? (
          <div className="grid gap-3 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
            {client.platforms.map((platform) => {
              const metricCount = metricGroups.find(
                (group) => group.platform.slug === platform.slug,
              )?.metrics.length;

              return (
                <a
                  key={platform.id}
                  href={`#metricas-${platform.slug}`}
                  className="interactive-row group flex items-center gap-3 rounded-xl p-3.5 transition-colors duration-200 hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  aria-label={`Ir para métricas de ${platform.name}`}
                >
                  <PlatformIcon platform={platform.slug} size={32} />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <span className="truncate text-sm font-semibold text-foreground">{platform.name}</span>
                      <ArrowDown className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden="true" />
                    </span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {metricCount ?? 0} {metricCount === 1 ? "métrica" : "métricas"}
                    </span>
                  </span>
                </a>
              );
            })}
            <a
              href="#origens-de-leads"
              className="interactive-row group flex items-center gap-3 rounded-xl p-3.5 transition-colors duration-200 hover:bg-surface-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              aria-label="Ir para origens de leads"
            >
              <IconBox icon={UsersRound} tone="lime" size="sm" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <span className="truncate text-sm font-semibold text-foreground">Origens de Leads</span>
                  <ArrowDown className="size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground" aria-hidden="true" />
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {client.lead_sources.length} {client.lead_sources.length === 1 ? "origem cadastrada" : "origens cadastradas"}
                </span>
              </span>
            </a>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhuma plataforma configurada.</p>
        )}
      </AppSurface>

      <AppSurface className="p-5 sm:p-7">
        <ClientMetricsManager
          clientId={client.id}
          groups={metricGroups}
          readOnly={readOnlyDemo}
        />
      </AppSurface>

      <AppSurface id="origens-de-leads" className="scroll-mt-6 p-5 sm:p-7">
        <LeadSourcesManager
          clientId={client.id}
          sources={client.lead_sources}
          readOnly={readOnlyDemo}
        />
      </AppSurface>

    </div>
  );
}
