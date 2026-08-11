create table public.metric_templates (
  id uuid primary key default gen_random_uuid(),
  platform_id uuid not null references public.platforms(id) on delete cascade,
  name text not null,
  slug text not null,
  value_type text not null,
  performance_direction text not null,
  comparison_mode text not null default 'percentage',
  decimal_places integer not null default 0,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint metric_templates_platform_slug_unique unique (platform_id, slug),
  constraint metric_templates_name_not_blank check (btrim(name) <> ''),
  constraint metric_templates_slug_format check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  constraint metric_templates_value_type_check check (
    value_type in ('integer', 'number', 'decimal', 'percentage', 'currency')
  ),
  constraint metric_templates_performance_direction_check check (
    performance_direction in ('higher_is_better', 'lower_is_better', 'neutral')
  ),
  constraint metric_templates_comparison_mode_check check (
    comparison_mode in ('percentage', 'absolute', 'none')
  ),
  constraint metric_templates_decimal_places_check check (
    decimal_places between 0 and 6
  )
);

create table public.client_metrics (
  id uuid primary key default gen_random_uuid(),
  client_platform_id uuid not null
    references public.client_platforms(id) on delete cascade,
  metric_template_id uuid
    references public.metric_templates(id) on delete set null,
  name text not null,
  slug text not null,
  value_type text not null,
  performance_direction text not null,
  comparison_mode text not null,
  decimal_places integer not null default 0,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_metrics_client_platform_slug_unique
    unique (client_platform_id, slug),
  constraint client_metrics_name_not_blank check (btrim(name) <> ''),
  constraint client_metrics_slug_format check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  constraint client_metrics_value_type_check check (
    value_type in ('integer', 'number', 'decimal', 'percentage', 'currency')
  ),
  constraint client_metrics_performance_direction_check check (
    performance_direction in ('higher_is_better', 'lower_is_better', 'neutral')
  ),
  constraint client_metrics_comparison_mode_check check (
    comparison_mode in ('percentage', 'absolute', 'none')
  ),
  constraint client_metrics_decimal_places_check check (
    decimal_places between 0 and 6
  )
);

create index client_metrics_metric_template_id_idx
  on public.client_metrics (metric_template_id);
create index client_metrics_active_order_idx
  on public.client_metrics (client_platform_id, is_active, sort_order, name);

create trigger metric_templates_set_updated_at
before update on public.metric_templates
for each row execute function public.set_updated_at();

create trigger client_metrics_set_updated_at
before update on public.client_metrics
for each row execute function public.set_updated_at();

insert into public.metric_templates (
  platform_id,
  name,
  slug,
  value_type,
  performance_direction,
  comparison_mode,
  decimal_places,
  sort_order
)
select
  platforms.id,
  seed.name,
  seed.metric_slug,
  seed.value_type,
  seed.performance_direction,
  'percentage',
  seed.decimal_places,
  seed.sort_order
from (
  values
    ('instagram', 'Visualizações', 'visualizacoes', 'integer', 'higher_is_better', 0, 10),
    ('instagram', 'Contas alcançadas', 'contas-alcancadas', 'integer', 'higher_is_better', 0, 20),
    ('instagram', 'Cliques no link', 'cliques-no-link', 'integer', 'higher_is_better', 0, 30),
    ('instagram', 'Visitas ao perfil', 'visitas-ao-perfil', 'integer', 'higher_is_better', 0, 40),
    ('instagram', 'Novos seguidores', 'novos-seguidores', 'integer', 'higher_is_better', 0, 50),
    ('instagram', 'Interações', 'interacoes', 'integer', 'higher_is_better', 0, 60),
    ('instagram', 'Seguidores', 'seguidores', 'integer', 'higher_is_better', 0, 70),

    ('facebook', 'Visualizações', 'visualizacoes', 'integer', 'higher_is_better', 0, 10),
    ('facebook', 'Visualizadores', 'visualizadores', 'integer', 'higher_is_better', 0, 20),
    ('facebook', 'Interações', 'interacoes', 'integer', 'higher_is_better', 0, 30),
    ('facebook', 'Cliques no link', 'cliques-no-link', 'integer', 'higher_is_better', 0, 40),
    ('facebook', 'Visitas', 'visitas', 'integer', 'higher_is_better', 0, 50),
    ('facebook', 'Novos seguidores', 'novos-seguidores', 'integer', 'higher_is_better', 0, 60),
    ('facebook', 'Seguidores', 'seguidores', 'integer', 'higher_is_better', 0, 70),

    ('linkedin', 'Impressões', 'impressoes', 'integer', 'higher_is_better', 0, 10),
    ('linkedin', 'Reações', 'reacoes', 'integer', 'higher_is_better', 0, 20),
    ('linkedin', 'Compartilhamentos', 'compartilhamentos', 'integer', 'higher_is_better', 0, 30),
    ('linkedin', 'Comentários', 'comentarios', 'integer', 'higher_is_better', 0, 40),
    ('linkedin', 'Visualizações', 'visualizacoes', 'integer', 'higher_is_better', 0, 50),
    ('linkedin', 'Visitantes', 'visitantes', 'integer', 'higher_is_better', 0, 60),
    ('linkedin', 'Novos seguidores', 'novos-seguidores', 'integer', 'higher_is_better', 0, 70),
    ('linkedin', 'Seguidores', 'seguidores', 'integer', 'higher_is_better', 0, 80),

    ('tiktok', 'Visualizações de vídeo', 'visualizacoes-de-video', 'integer', 'higher_is_better', 0, 10),
    ('tiktok', 'Visualizações do perfil', 'visualizacoes-do-perfil', 'integer', 'higher_is_better', 0, 20),
    ('tiktok', 'Curtidas', 'curtidas', 'integer', 'higher_is_better', 0, 30),
    ('tiktok', 'Comentários', 'comentarios', 'integer', 'higher_is_better', 0, 40),
    ('tiktok', 'Compartilhamentos', 'compartilhamentos', 'integer', 'higher_is_better', 0, 50),
    ('tiktok', 'Novos seguidores', 'novos-seguidores', 'integer', 'higher_is_better', 0, 60),
    ('tiktok', 'Seguidores', 'seguidores', 'integer', 'higher_is_better', 0, 70),

    ('meta-ads', 'Investimento', 'investimento', 'currency', 'neutral', 2, 10),
    ('meta-ads', 'Impressões', 'impressoes', 'integer', 'higher_is_better', 0, 20),
    ('meta-ads', 'Alcance', 'alcance', 'integer', 'higher_is_better', 0, 30),
    ('meta-ads', 'Cliques', 'cliques', 'integer', 'higher_is_better', 0, 40),
    ('meta-ads', 'CTR', 'ctr', 'percentage', 'higher_is_better', 2, 50),
    ('meta-ads', 'CPC', 'cpc', 'currency', 'lower_is_better', 2, 60),
    ('meta-ads', 'CPM', 'cpm', 'currency', 'neutral', 2, 70),
    ('meta-ads', 'Leads', 'leads', 'integer', 'higher_is_better', 0, 80),
    ('meta-ads', 'CPL', 'cpl', 'currency', 'lower_is_better', 2, 90),

    ('google-ads', 'Investimento', 'investimento', 'currency', 'neutral', 2, 10),
    ('google-ads', 'Impressões', 'impressoes', 'integer', 'higher_is_better', 0, 20),
    ('google-ads', 'Cliques', 'cliques', 'integer', 'higher_is_better', 0, 30),
    ('google-ads', 'CTR', 'ctr', 'percentage', 'higher_is_better', 2, 40),
    ('google-ads', 'CPC', 'cpc', 'currency', 'lower_is_better', 2, 50),
    ('google-ads', 'Conversões', 'conversoes', 'integer', 'higher_is_better', 0, 60),
    ('google-ads', 'CPA', 'cpa', 'currency', 'lower_is_better', 2, 70),

    ('google-analytics', 'Usuários', 'usuarios', 'integer', 'higher_is_better', 0, 10),
    ('google-analytics', 'Novos usuários', 'novos-usuarios', 'integer', 'higher_is_better', 0, 20),
    ('google-analytics', 'Sessões', 'sessoes', 'integer', 'higher_is_better', 0, 30),
    ('google-analytics', 'Visualizações', 'visualizacoes', 'integer', 'higher_is_better', 0, 40),
    ('google-analytics', 'Contagem de eventos', 'contagem-de-eventos', 'integer', 'higher_is_better', 0, 50),
    ('google-analytics', 'Eventos principais', 'eventos-principais', 'integer', 'higher_is_better', 0, 60),

    ('google-meu-negocio', 'Visualizações', 'visualizacoes', 'integer', 'higher_is_better', 0, 10),
    ('google-meu-negocio', 'Interações', 'interacoes', 'integer', 'higher_is_better', 0, 20),
    ('google-meu-negocio', 'Chamadas', 'chamadas', 'integer', 'higher_is_better', 0, 30),
    ('google-meu-negocio', 'Rotas', 'rotas', 'integer', 'higher_is_better', 0, 40),
    ('google-meu-negocio', 'Cliques no site', 'cliques-no-site', 'integer', 'higher_is_better', 0, 50)
) as seed (
  platform_slug,
  name,
  metric_slug,
  value_type,
  performance_direction,
  decimal_places,
  sort_order
)
join public.platforms on platforms.slug = seed.platform_slug
on conflict (platform_id, slug) do update
set
  name = excluded.name,
  value_type = excluded.value_type,
  performance_direction = excluded.performance_direction,
  comparison_mode = excluded.comparison_mode,
  decimal_places = excluded.decimal_places,
  sort_order = excluded.sort_order;

create or replace function public.clone_metric_templates_for_client_platform()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  insert into public.client_metrics (
    client_platform_id,
    metric_template_id,
    name,
    slug,
    value_type,
    performance_direction,
    comparison_mode,
    decimal_places,
    sort_order,
    is_active
  )
  select
    new.id,
    metric_templates.id,
    metric_templates.name,
    metric_templates.slug,
    metric_templates.value_type,
    metric_templates.performance_direction,
    metric_templates.comparison_mode,
    metric_templates.decimal_places,
    metric_templates.sort_order,
    true
  from public.metric_templates
  where metric_templates.platform_id = new.platform_id
    and metric_templates.is_active = true
  on conflict (client_platform_id, slug) do nothing;

  return new;
end;
$$;

revoke all on function public.clone_metric_templates_for_client_platform()
from public, anon, authenticated;

create trigger client_platforms_clone_metric_templates
after insert or update of is_active on public.client_platforms
for each row
when (new.is_active = true)
execute function public.clone_metric_templates_for_client_platform();

insert into public.client_metrics (
  client_platform_id,
  metric_template_id,
  name,
  slug,
  value_type,
  performance_direction,
  comparison_mode,
  decimal_places,
  sort_order,
  is_active
)
select
  client_platforms.id,
  metric_templates.id,
  metric_templates.name,
  metric_templates.slug,
  metric_templates.value_type,
  metric_templates.performance_direction,
  metric_templates.comparison_mode,
  metric_templates.decimal_places,
  metric_templates.sort_order,
  true
from public.client_platforms
join public.metric_templates
  on metric_templates.platform_id = client_platforms.platform_id
where metric_templates.is_active = true
on conflict (client_platform_id, slug) do nothing;

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  period_start date not null,
  status text not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reports_client_period_unique unique (client_id, period_start),
  constraint reports_period_first_day_check check (
    extract(day from period_start) = 1
  ),
  constraint reports_status_check check (
    status in ('draft', 'complete', 'published')
  )
);

create table public.report_platforms (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  client_platform_id uuid
    references public.client_platforms(id) on delete set null,
  platform_id uuid references public.platforms(id) on delete set null,
  platform_name text not null,
  platform_slug text not null,
  category text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint report_platforms_report_slug_unique unique (report_id, platform_slug),
  constraint report_platforms_name_not_blank check (btrim(platform_name) <> ''),
  constraint report_platforms_slug_format check (
    platform_slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  constraint report_platforms_category_not_blank check (btrim(category) <> '')
);

create table public.report_metrics (
  id uuid primary key default gen_random_uuid(),
  report_platform_id uuid not null
    references public.report_platforms(id) on delete cascade,
  client_metric_id uuid references public.client_metrics(id) on delete set null,
  name text not null,
  slug text not null,
  value_type text not null,
  performance_direction text not null,
  comparison_mode text not null,
  decimal_places integer not null default 0,
  sort_order integer not null default 0,
  value numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint report_metrics_platform_slug_unique unique (report_platform_id, slug),
  constraint report_metrics_name_not_blank check (btrim(name) <> ''),
  constraint report_metrics_slug_format check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  constraint report_metrics_value_type_check check (
    value_type in ('integer', 'number', 'decimal', 'percentage', 'currency')
  ),
  constraint report_metrics_performance_direction_check check (
    performance_direction in ('higher_is_better', 'lower_is_better', 'neutral')
  ),
  constraint report_metrics_comparison_mode_check check (
    comparison_mode in ('percentage', 'absolute', 'none')
  ),
  constraint report_metrics_decimal_places_check check (
    decimal_places between 0 and 6
  )
);

create table public.report_lead_sources (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  client_lead_source_id uuid
    references public.client_lead_sources(id) on delete set null,
  name text not null,
  slug text not null,
  sort_order integer not null default 0,
  value integer,
  created_at timestamptz not null default now(),
  constraint report_lead_sources_report_slug_unique unique (report_id, slug),
  constraint report_lead_sources_name_not_blank check (btrim(name) <> ''),
  constraint report_lead_sources_slug_format check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  )
);

create index reports_period_status_idx
  on public.reports (period_start desc, status);
create index report_platforms_client_platform_id_idx
  on public.report_platforms (client_platform_id);
create index report_platforms_platform_id_idx
  on public.report_platforms (platform_id);
create index report_metrics_client_metric_id_idx
  on public.report_metrics (client_metric_id);
create index report_lead_sources_client_source_id_idx
  on public.report_lead_sources (client_lead_source_id);

create trigger reports_set_updated_at
before update on public.reports
for each row execute function public.set_updated_at();

create trigger report_metrics_set_updated_at
before update on public.report_metrics
for each row execute function public.set_updated_at();

create or replace function public.create_monthly_report(
  p_client_id uuid,
  p_period_start date
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  new_report_id uuid;
begin
  if p_client_id is null then
    raise exception using
      errcode = '22004',
      message = 'client_id_required';
  end if;

  if p_period_start is null or extract(day from p_period_start) <> 1 then
    raise exception using
      errcode = '22007',
      message = 'period_start_must_be_first_day';
  end if;

  if not exists (
    select 1
    from public.clients
    where clients.id = p_client_id
      and clients.is_active = true
  ) then
    raise exception using
      errcode = 'P0002',
      message = 'client_not_found_or_inactive';
  end if;

  insert into public.reports (client_id, period_start)
  values (p_client_id, p_period_start)
  returning reports.id into new_report_id;

  insert into public.report_platforms (
    report_id,
    client_platform_id,
    platform_id,
    platform_name,
    platform_slug,
    category,
    sort_order
  )
  select
    new_report_id,
    client_platforms.id,
    platforms.id,
    platforms.name,
    platforms.slug,
    platforms.category,
    platforms.sort_order
  from public.client_platforms
  join public.platforms
    on platforms.id = client_platforms.platform_id
  where client_platforms.client_id = p_client_id
    and client_platforms.is_active = true
    and platforms.is_active = true
  order by platforms.sort_order, platforms.name;

  insert into public.report_metrics (
    report_platform_id,
    client_metric_id,
    name,
    slug,
    value_type,
    performance_direction,
    comparison_mode,
    decimal_places,
    sort_order
  )
  select
    report_platforms.id,
    client_metrics.id,
    client_metrics.name,
    client_metrics.slug,
    client_metrics.value_type,
    client_metrics.performance_direction,
    client_metrics.comparison_mode,
    client_metrics.decimal_places,
    client_metrics.sort_order
  from public.report_platforms
  join public.client_metrics
    on client_metrics.client_platform_id = report_platforms.client_platform_id
  where report_platforms.report_id = new_report_id
    and client_metrics.is_active = true
  order by report_platforms.sort_order, client_metrics.sort_order, client_metrics.name;

  insert into public.report_lead_sources (
    report_id,
    client_lead_source_id,
    name,
    slug,
    sort_order
  )
  select
    new_report_id,
    client_lead_sources.id,
    client_lead_sources.name,
    client_lead_sources.slug,
    client_lead_sources.sort_order
  from public.client_lead_sources
  where client_lead_sources.client_id = p_client_id
    and client_lead_sources.is_active = true
  order by client_lead_sources.sort_order, client_lead_sources.name;

  return new_report_id;
end;
$$;

revoke all on function public.create_monthly_report(uuid, date) from public, anon;
grant execute on function public.create_monthly_report(uuid, date) to authenticated;

alter table public.metric_templates enable row level security;
alter table public.client_metrics enable row level security;
alter table public.reports enable row level security;
alter table public.report_platforms enable row level security;
alter table public.report_metrics enable row level security;
alter table public.report_lead_sources enable row level security;

revoke all on table public.metric_templates from anon;
revoke all on table public.client_metrics from anon;
revoke all on table public.reports from anon;
revoke all on table public.report_platforms from anon;
revoke all on table public.report_metrics from anon;
revoke all on table public.report_lead_sources from anon;

grant select, insert, update, delete on table public.metric_templates to authenticated;
grant select, insert, update, delete on table public.client_metrics to authenticated;
grant select, insert, update, delete on table public.reports to authenticated;
grant select, insert, update, delete on table public.report_platforms to authenticated;
grant select, insert, update, delete on table public.report_metrics to authenticated;
grant select, insert, update, delete on table public.report_lead_sources to authenticated;

create policy "Authenticated users can manage metric templates"
on public.metric_templates
for all
to authenticated
using (true)
with check (true);

create policy "Authenticated users can manage client metrics"
on public.client_metrics
for all
to authenticated
using (true)
with check (true);

create policy "Authenticated users can manage reports"
on public.reports
for all
to authenticated
using (true)
with check (true);

create policy "Authenticated users can manage report platforms"
on public.report_platforms
for all
to authenticated
using (true)
with check (true);

create policy "Authenticated users can manage report metrics"
on public.report_metrics
for all
to authenticated
using (true)
with check (true);

create policy "Authenticated users can manage report lead sources"
on public.report_lead_sources
for all
to authenticated
using (true)
with check (true);
