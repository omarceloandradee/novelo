import {
  ArrowDown,
  ArrowLeft,
  BarChart3,
  ExternalLink,
  Gauge,
  Layers3,
  Palette,
  Pencil,
} from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ClientBreadcrumbs } from "@/components/clients/client-breadcrumbs";
import { ClientLogo } from "@/components/clients/client-logo";
import { ClientMetricsManager } from "@/components/clients/client-metrics-manager";
import { ClientStatus } from "@/components/clients/client-status";
import { DeleteClientDialog } from "@/components/clients/delete-client-dialog";
import { LeadSourcesManager } from "@/components/clients/lead-sources-manager";
import { PageHeader } from "@/components/shared/page-header";
import { PlatformIcon } from "@/components/shared/platform-icon";
import { AppSurface, IconBox } from "@/components/shared/product-ui";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getClientLogoUrl } from "@/lib/clients/logo";
import { getClient, getClientMetricGroups } from "@/lib/data/clients";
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

  const [client, metricGroups] = await Promise.all([
    getClient(id),
    getClientMetricGroups(id),
  ]);
  if (!client) notFound();

  return (
    <div className="space-y-7">
      <ClientBreadcrumbs clientId={client.id} clientName={client.name} current="details" />
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <PageHeader
          title={client.name}
          description="Identidade, canais e estrutura de medição deste cliente."
        />
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild>
            <Link href="/clientes"><ArrowLeft aria-hidden="true" />Voltar</Link>
          </Button>
          <Button asChild>
            <Link href={`/clientes/${client.id}/editar`}><Pencil aria-hidden="true" />Editar cliente</Link>
          </Button>
        </div>
      </div>

      {status === "created" || status === "updated" ? (
        <Alert className="border-emerald-200 bg-emerald-50 dark:border-emerald-400/25 dark:bg-emerald-400/10">
          <AlertDescription className="text-foreground">
            Cliente {status === "created" ? "criado" : "atualizado"} com sucesso.
          </AlertDescription>
        </Alert>
      ) : null}

      <section className="grid gap-4 overflow-hidden rounded-3xl bg-primary-container p-6 text-white shadow-elevated lg:grid-cols-12 lg:p-10">
        <article className="relative p-0 lg:col-span-5">
          <div className="relative flex h-full min-h-72 flex-col justify-between">
            <div className="flex items-start justify-between gap-4">
              <ClientLogo
                name={client.name}
                url={getClientLogoUrl(client.logo_url)}
                className="size-20 rounded-full bg-card sm:size-24"
              />
              <div>
                <ClientStatus isActive={client.is_active} />
              </div>
            </div>
            <div className="mt-10">
              <p className="font-heading text-xs font-bold uppercase tracking-[0.1em] text-white/55">
                Identidade principal
              </p>
              <h2 className="font-heading mt-2 text-3xl font-bold tracking-[-0.045em] text-white sm:text-4xl">
                {client.name}
              </h2>
              <p className="mt-2 text-sm text-white/65">/{client.slug}</p>
            </div>
          </div>
        </article>

        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
          <AppSurface className="border border-white/10 bg-white/[0.09] p-5 shadow-none">
            <IconBox icon={Gauge} tone="violet" />
            <p className="mt-7 text-[11px] font-bold uppercase tracking-[0.08em] text-white/55">Plataformas</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-white tabular-nums">
              {client.platforms.length}
            </p>
          </AppSurface>

          <AppSurface className="border border-white/10 bg-white/[0.09] p-5 shadow-none">
            <IconBox icon={BarChart3} tone="lilac" />
            <p className="mt-7 text-[11px] font-bold uppercase tracking-[0.08em] text-white/55">Indicadores adicionais</p>
            <p className="mt-1 text-3xl font-semibold tracking-tight text-white tabular-nums">
              {client.lead_sources.length}
            </p>
          </AppSurface>

          <AppSurface className="border border-white/10 bg-white/[0.09] p-5 shadow-none sm:col-span-2">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-white/55">Site do cliente</p>
                {client.website ? (
                  <a
                    href={client.website}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex max-w-full items-center gap-2 break-all font-semibold text-white hover:text-white/75 hover:underline"
                  >
                    {client.website}<ExternalLink className="size-4 shrink-0" aria-hidden="true" />
                  </a>
                ) : (
                  <p className="mt-2 font-semibold text-white/65">Não informado</p>
                )}
              </div>
              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.08] px-3 py-2">
                <Palette className="size-4 text-white/65" aria-hidden="true" />
                <span
                  className="size-5 rounded-full ring-2 ring-white"
                  style={{ backgroundColor: client.primary_color ?? "#483EA2" }}
                  aria-label={`Cor ${client.primary_color ?? "padrão"}`}
                />
              </div>
            </div>
          </AppSurface>
        </div>
      </section>

      <AppSurface className="p-0">
        <div className="flex flex-col gap-4 border-b border-border/80 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="flex items-center gap-3">
            <IconBox icon={Layers3} />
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
                  className="group flex items-center gap-3 rounded-2xl bg-surface-soft p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary/10 dark:hover:bg-primary/20 hover:shadow-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  aria-label={`Ir para métricas de ${platform.name}`}
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-card shadow-surface">
                    <PlatformIcon platform={platform.slug} size={24} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-foreground">{platform.name}</span>
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {metricCount ?? 0} {metricCount === 1 ? "métrica" : "métricas"}
                    </span>
                  </span>
                  <ArrowDown className="size-4 shrink-0 text-primary transition-transform duration-200 group-hover:translate-y-0.5 dark:text-white" aria-hidden="true" />
                </a>
              );
            })}
            <a
              href="#origens-de-leads"
              className="group flex items-center gap-3 rounded-2xl bg-surface-soft p-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary/10 dark:hover:bg-primary/20 hover:shadow-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              aria-label="Ir para indicadores adicionais"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-card text-primary shadow-surface dark:text-white">
                <BarChart3 className="size-5" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-foreground">Indicadores adicionais</span>
                <span className="mt-0.5 block text-xs text-muted-foreground">
                  {client.lead_sources.length} {client.lead_sources.length === 1 ? "indicador cadastrado" : "indicadores cadastrados"}
                </span>
              </span>
              <ArrowDown className="size-4 shrink-0 text-primary transition-transform duration-200 group-hover:translate-y-0.5 dark:text-white" aria-hidden="true" />
            </a>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nenhuma plataforma configurada.</p>
        )}
      </AppSurface>

      <AppSurface className="p-5 sm:p-7">
        <ClientMetricsManager clientId={client.id} groups={metricGroups} />
      </AppSurface>

      <AppSurface id="origens-de-leads" className="scroll-mt-6 p-5 sm:p-7">
        <LeadSourcesManager clientId={client.id} sources={client.lead_sources} />
      </AppSurface>

      <div className="flex justify-end pt-2">
        <DeleteClientDialog clientId={client.id} clientName={client.name} redirectAfterDelete />
      </div>
    </div>
  );
}
