-- Create client_lead_source_metrics and report_lead_source_metrics to evolve Lead Sources into grouped metrics.

create table public.client_lead_source_metrics (
  id uuid primary key default gen_random_uuid(),
  client_lead_source_id uuid not null references public.client_lead_sources(id) on delete cascade,
  name text not null,
  slug text not null,
  value_type text not null default 'integer',
  performance_direction text not null default 'higher_is_better',
  comparison_mode text not null default 'percentage',
  decimal_places integer not null default 0,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_lead_source_metrics_source_slug_unique unique (client_lead_source_id, slug),
  constraint client_lead_source_metrics_name_not_blank check (btrim(name) <> ''),
  constraint client_lead_source_metrics_slug_format check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  constraint client_lead_source_metrics_value_type_check check (
    value_type in ('integer', 'number', 'decimal', 'percentage', 'currency')
  ),
  constraint client_lead_source_metrics_performance_direction_check check (
    performance_direction in ('higher_is_better', 'lower_is_better', 'neutral')
  ),
  constraint client_lead_source_metrics_comparison_mode_check check (
    comparison_mode in ('percentage', 'absolute', 'none')
  ),
  constraint client_lead_source_metrics_decimal_places_check check (
    decimal_places between 0 and 6
  )
);

create index client_lead_source_metrics_active_order_idx
  on public.client_lead_source_metrics (client_lead_source_id, is_active, sort_order, name);

create trigger client_lead_source_metrics_set_updated_at
before update on public.client_lead_source_metrics
for each row execute function public.set_updated_at();

create table public.report_lead_source_metrics (
  id uuid primary key default gen_random_uuid(),
  report_lead_source_id uuid not null references public.report_lead_sources(id) on delete cascade,
  client_lead_source_metric_id uuid references public.client_lead_source_metrics(id) on delete set null,
  name text not null,
  slug text not null,
  value_type text not null default 'integer',
  performance_direction text not null default 'higher_is_better',
  comparison_mode text not null default 'percentage',
  decimal_places integer not null default 0,
  sort_order integer not null default 0,
  value numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint report_lead_source_metrics_source_slug_unique unique (report_lead_source_id, slug),
  constraint report_lead_source_metrics_name_not_blank check (btrim(name) <> ''),
  constraint report_lead_source_metrics_slug_format check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  constraint report_lead_source_metrics_value_type_check check (
    value_type in ('integer', 'number', 'decimal', 'percentage', 'currency')
  ),
  constraint report_lead_source_metrics_performance_direction_check check (
    performance_direction in ('higher_is_better', 'lower_is_better', 'neutral')
  ),
  constraint report_lead_source_metrics_comparison_mode_check check (
    comparison_mode in ('percentage', 'absolute', 'none')
  ),
  constraint report_lead_source_metrics_decimal_places_check check (
    decimal_places between 0 and 6
  )
);

create index report_lead_source_metrics_client_metric_id_idx
  on public.report_lead_source_metrics (client_lead_source_metric_id);

create trigger report_lead_source_metrics_set_updated_at
before update on public.report_lead_source_metrics
for each row execute function public.set_updated_at();

-- Backfill client_lead_source_metrics for all existing client_lead_sources
insert into public.client_lead_source_metrics (
  client_lead_source_id,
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
  cls.id,
  'Leads',
  'leads',
  coalesce(cls.value_type, 'integer'),
  coalesce(cls.performance_direction, 'higher_is_better'),
  coalesce(cls.comparison_mode, 'percentage'),
  coalesce(cls.decimal_places, 0),
  10,
  cls.is_active
from public.client_lead_sources cls
on conflict (client_lead_source_id, slug) do nothing;

-- Backfill report_lead_source_metrics for all existing report_lead_sources
insert into public.report_lead_source_metrics (
  report_lead_source_id,
  client_lead_source_metric_id,
  name,
  slug,
  value_type,
  performance_direction,
  comparison_mode,
  decimal_places,
  sort_order,
  value
)
select
  rls.id,
  clsm.id,
  'Leads',
  'leads',
  coalesce(rls.value_type, 'integer'),
  coalesce(rls.performance_direction, 'higher_is_better'),
  coalesce(rls.comparison_mode, 'percentage'),
  coalesce(rls.decimal_places, 0),
  10,
  rls.value
from public.report_lead_sources rls
left join public.client_lead_source_metrics clsm
  on clsm.client_lead_source_id = rls.client_lead_source_id
  and clsm.slug = 'leads'
on conflict (report_lead_source_id, slug) do nothing;

-- Parent Lock & Hardening for report_lead_source_metrics
create function private.enforce_report_lead_source_metric_parent_lock()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_source_id uuid;
  v_report_id uuid;
  v_source_ids uuid[];
  v_report_ids uuid[] := '{}';
  v_locked_report_id uuid;
begin
  if tg_op = 'INSERT' then
    v_source_ids := array[new.report_lead_source_id];
  elsif tg_op = 'DELETE' then
    v_source_ids := array[old.report_lead_source_id];
  else
    v_source_ids := array[old.report_lead_source_id, new.report_lead_source_id];
  end if;

  for v_source_id in
    select distinct source_ids.id
    from unnest(v_source_ids) as source_ids(id)
    where source_ids.id is not null
    order by source_ids.id asc
  loop
    select report_lead_sources.report_id
    into v_report_id
    from public.report_lead_sources as report_lead_sources
    where report_lead_sources.id = v_source_id;

    if not found then
      if tg_op = 'DELETE' then
        continue;
      end if;

      raise exception 'report lead source parent not found';
    end if;

    v_report_ids := array_append(v_report_ids, v_report_id);
  end loop;

  for v_locked_report_id in
    select distinct report_ids.id
    from unnest(v_report_ids) as report_ids(id)
    where report_ids.id is not null
    order by report_ids.id asc
  loop
    perform 1
    from public.reports as reports
    where reports.id = v_locked_report_id
    for update;

    if not found and tg_op <> 'DELETE' then
      raise exception 'report parent not found';
    end if;
  end loop;

  if tg_op <> 'DELETE' then
    for v_source_id in
      select distinct source_ids.id
      from unnest(v_source_ids) as source_ids(id)
      where source_ids.id is not null
      order by source_ids.id asc
    loop
      select report_lead_sources.report_id
      into v_report_id
      from public.report_lead_sources as report_lead_sources
      where report_lead_sources.id = v_source_id;

      if not found or not (v_report_id = any(v_report_ids)) then
        raise exception 'report lead source parent changed concurrently; retry';
      end if;
    end loop;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;

  return new;
end;
$$;

create trigger report_lead_source_metrics_enforce_parent_lock
before insert or update or delete on public.report_lead_source_metrics
for each row
execute function private.enforce_report_lead_source_metric_parent_lock();

revoke all on function private.enforce_report_lead_source_metric_parent_lock()
from public, anon, authenticated;

-- RLS and Grants
alter table public.client_lead_source_metrics enable row level security;
alter table public.report_lead_source_metrics enable row level security;

revoke all on table public.client_lead_source_metrics from anon, public;
revoke all on table public.report_lead_source_metrics from anon, public;

grant select, insert, update, delete on table public.client_lead_source_metrics to authenticated;
grant select, insert, update, delete on table public.report_lead_source_metrics to authenticated;

create policy "Authenticated users can manage client lead source metrics"
on public.client_lead_source_metrics
for all
to authenticated
using (true)
with check (true);

create policy "Authenticated users can manage report lead source metrics"
on public.report_lead_source_metrics
for all
to authenticated
using (true)
with check (true);

-- Update create_monthly_report to snapshot lead sources and their metrics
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

  insert into public.reports (
    client_id,
    period_start,
    client_name_snapshot,
    client_logo_url_snapshot,
    client_primary_color_snapshot,
    client_website_snapshot
  )
  select
    clients.id,
    p_period_start,
    clients.name,
    clients.logo_url,
    clients.primary_color,
    clients.website
  from public.clients as clients
  where clients.id = p_client_id
    and clients.is_active = true
  returning reports.id into new_report_id;

  if new_report_id is null then
    raise exception using
      errcode = 'P0002',
      message = 'client_not_found_or_inactive';
  end if;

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
    value_type,
    performance_direction,
    comparison_mode,
    decimal_places,
    sort_order
  )
  select
    new_report_id,
    client_lead_sources.id,
    client_lead_sources.name,
    client_lead_sources.slug,
    client_lead_sources.value_type,
    client_lead_sources.performance_direction,
    client_lead_sources.comparison_mode,
    client_lead_sources.decimal_places,
    client_lead_sources.sort_order
  from public.client_lead_sources
  where client_lead_sources.client_id = p_client_id
    and client_lead_sources.is_active = true
    and exists (
      select 1
      from public.client_lead_source_metrics as clsm
      where clsm.client_lead_source_id = client_lead_sources.id
        and clsm.is_active = true
    )
  order by client_lead_sources.sort_order, client_lead_sources.name;

  insert into public.report_lead_source_metrics (
    report_lead_source_id,
    client_lead_source_metric_id,
    name,
    slug,
    value_type,
    performance_direction,
    comparison_mode,
    decimal_places,
    sort_order
  )
  select
    report_lead_sources.id,
    client_lead_source_metrics.id,
    client_lead_source_metrics.name,
    client_lead_source_metrics.slug,
    client_lead_source_metrics.value_type,
    client_lead_source_metrics.performance_direction,
    client_lead_source_metrics.comparison_mode,
    client_lead_source_metrics.decimal_places,
    client_lead_source_metrics.sort_order
  from public.report_lead_sources
  join public.client_lead_source_metrics
    on client_lead_source_metrics.client_lead_source_id = report_lead_sources.client_lead_source_id
  where report_lead_sources.report_id = new_report_id
    and client_lead_source_metrics.is_active = true
  order by report_lead_sources.sort_order, client_lead_source_metrics.sort_order, client_lead_source_metrics.name;

  return new_report_id;
end;
$$;

-- Update get_public_report_payload to export nested leadSources with metrics
create or replace function public.get_public_report_payload(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  current_report record;
  previous_report_id uuid;
  previous_period_start date;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43,128}$' then
    return null;
  end if;

  select
    reports.id,
    reports.client_id,
    reports.period_start,
    reports.status,
    reports.allow_unpublished_previous_comparison,
    reports.client_name_snapshot,
    reports.client_logo_url_snapshot,
    reports.client_primary_color_snapshot,
    reports.client_website_snapshot
  into current_report
  from public.report_public_links as public_links
  join public.reports as reports
    on reports.id = public_links.report_id
  where public_links.token = p_token
    and public_links.is_active = true
    and (public_links.expires_at is null or public_links.expires_at > now())
    and reports.status = 'published';

  if not found then
    return null;
  end if;

  previous_period_start := (current_report.period_start - interval '1 month')::date;

  select reports.id
  into previous_report_id
  from public.reports as reports
  where reports.client_id = current_report.client_id
    and reports.period_start = previous_period_start
    and (
      reports.status = 'published'
      or (
        current_report.allow_unpublished_previous_comparison
        and reports.status = 'complete'
      )
    );

  return jsonb_build_object(
    'report', jsonb_build_object(
      'status', current_report.status,
      'periodStart', current_report.period_start,
      'previousPeriodStart', previous_period_start,
      'previousReportExists', previous_report_id is not null
    ),
    'client', jsonb_build_object(
      'name', current_report.client_name_snapshot,
      'logoPath', current_report.client_logo_url_snapshot,
      'primaryColor', current_report.client_primary_color_snapshot,
      'website', current_report.client_website_snapshot
    ),
    'platforms', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'key', report_platforms.platform_slug,
          'name', report_platforms.platform_name,
          'slug', report_platforms.platform_slug,
          'category', report_platforms.category,
          'sortOrder', report_platforms.sort_order,
          'metrics', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'key', report_metrics.slug,
                'name', report_metrics.name,
                'slug', report_metrics.slug,
                'valueType', report_metrics.value_type,
                'performanceDirection', report_metrics.performance_direction,
                'comparisonMode', report_metrics.comparison_mode,
                'decimalPlaces', report_metrics.decimal_places,
                'sortOrder', report_metrics.sort_order,
                'currentValue', report_metrics.value,
                'previousValue', (
                  select previous_metrics.value
                  from public.report_platforms as previous_platforms
                  join public.report_metrics as previous_metrics
                    on previous_metrics.report_platform_id = previous_platforms.id
                  where previous_platforms.report_id = previous_report_id
                    and (
                      (
                        report_metrics.client_metric_id is not null
                        and previous_metrics.client_metric_id = report_metrics.client_metric_id
                      )
                      or (
                        previous_platforms.platform_slug = report_platforms.platform_slug
                        and previous_metrics.slug = report_metrics.slug
                      )
                    )
                  order by
                    case
                      when report_metrics.client_metric_id is not null
                        and previous_metrics.client_metric_id = report_metrics.client_metric_id
                      then 0
                      else 1
                    end
                  limit 1
                )
              )
              order by report_metrics.sort_order, report_metrics.name
            )
            from public.report_metrics
            where report_metrics.report_platform_id = report_platforms.id
          ), '[]'::jsonb)
        )
        order by report_platforms.sort_order, report_platforms.platform_name
      )
      from public.report_platforms
      where report_platforms.report_id = current_report.id
    ), '[]'::jsonb),
    'leadSources', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'key', report_lead_sources.slug,
          'name', report_lead_sources.name,
          'slug', report_lead_sources.slug,
          'sortOrder', report_lead_sources.sort_order,
          'metrics', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'key', report_lead_source_metrics.slug,
                'name', report_lead_source_metrics.name,
                'slug', report_lead_source_metrics.slug,
                'valueType', report_lead_source_metrics.value_type,
                'performanceDirection', report_lead_source_metrics.performance_direction,
                'comparisonMode', report_lead_source_metrics.comparison_mode,
                'decimalPlaces', report_lead_source_metrics.decimal_places,
                'sortOrder', report_lead_source_metrics.sort_order,
                'currentValue', report_lead_source_metrics.value,
                'previousValue', (
                  select previous_metrics.value
                  from public.report_lead_sources as previous_sources
                  join public.report_lead_source_metrics as previous_metrics
                    on previous_metrics.report_lead_source_id = previous_sources.id
                  where previous_sources.report_id = previous_report_id
                    and (
                      (
                        report_lead_sources.client_lead_source_id is not null
                        and previous_sources.client_lead_source_id = report_lead_sources.client_lead_source_id
                      )
                      or previous_sources.slug = report_lead_sources.slug
                    )
                    and (
                      (
                        report_lead_source_metrics.client_lead_source_metric_id is not null
                        and previous_metrics.client_lead_source_metric_id = report_lead_source_metrics.client_lead_source_metric_id
                      )
                      or previous_metrics.slug = report_lead_source_metrics.slug
                    )
                  order by
                    case
                      when report_lead_source_metrics.client_lead_source_metric_id is not null
                        and previous_metrics.client_lead_source_metric_id = report_lead_source_metrics.client_lead_source_metric_id
                      then 0
                      else 1
                    end
                  limit 1
                )
              )
              order by report_lead_source_metrics.sort_order, report_lead_source_metrics.name
            )
            from public.report_lead_source_metrics
            where report_lead_source_metrics.report_lead_source_id = report_lead_sources.id
          ), '[]'::jsonb)
        )
        order by report_lead_sources.sort_order, report_lead_sources.name
      )
      from public.report_lead_sources
      where report_lead_sources.report_id = current_report.id
    ), '[]'::jsonb)
  );
end;
$$;

-- Update private.build_consolidated_published_payload to export V2 nested leadSources structure
create or replace function private.build_consolidated_published_payload(
  p_consolidated_report_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_payload jsonb;
begin
  if p_consolidated_report_id is null then
    raise exception using errcode = '22004', message = 'consolidated_report_id_required';
  end if;

  with current_reports as materialized (
    select
      reports.id,
      reports.period_start,
      reports.allow_unpublished_previous_comparison,
      reports.client_name_snapshot,
      reports.client_logo_url_snapshot,
      reports.client_primary_color_snapshot,
      reports.client_website_snapshot
    from public.consolidated_report_items as items
    join public.reports as reports
      on reports.id = items.report_id
    where items.consolidated_report_id = p_consolidated_report_id
  ), period_summary as materialized (
    select
      min(current_reports.period_start) as start_period,
      max(current_reports.period_start) as end_period,
      coalesce(
        jsonb_agg(current_reports.period_start order by current_reports.period_start),
        '[]'::jsonb
      ) as included_periods
    from current_reports
  ), reports_payload as materialized (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'periodStart', current_reports.period_start,
          'previousPeriodStart',
            (current_reports.period_start - interval '1 month')::date,
          'previousReportExists', previous_reports.id is not null,
          'client', jsonb_build_object(
            'name', current_reports.client_name_snapshot,
            'logoPath', current_reports.client_logo_url_snapshot,
            'primaryColor', current_reports.client_primary_color_snapshot,
            'website', current_reports.client_website_snapshot
          ),
          'platforms', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'key', report_platforms.platform_slug,
                'name', report_platforms.platform_name,
                'slug', report_platforms.platform_slug,
                'category', report_platforms.category,
                'sortOrder', report_platforms.sort_order,
                'metrics', coalesce((
                  select jsonb_agg(
                    jsonb_build_object(
                      'key', report_metrics.slug,
                      'name', report_metrics.name,
                      'slug', report_metrics.slug,
                      'valueType', report_metrics.value_type,
                      'performanceDirection', report_metrics.performance_direction,
                      'comparisonMode', report_metrics.comparison_mode,
                      'decimalPlaces', report_metrics.decimal_places,
                      'sortOrder', report_metrics.sort_order,
                      'currentValue', report_metrics.value,
                      'previousValue', (
                        select previous_metrics.value
                        from public.report_platforms as previous_platforms
                        join public.report_metrics as previous_metrics
                          on previous_metrics.report_platform_id = previous_platforms.id
                        where previous_platforms.report_id = previous_reports.id
                          and (
                            (
                              report_metrics.client_metric_id is not null
                              and previous_metrics.client_metric_id = report_metrics.client_metric_id
                            )
                            or (
                              previous_platforms.platform_slug = report_platforms.platform_slug
                              and previous_metrics.slug = report_metrics.slug
                            )
                          )
                        order by
                          case
                            when report_metrics.client_metric_id is not null
                              and previous_metrics.client_metric_id = report_metrics.client_metric_id
                            then 0
                            else 1
                          end,
                          previous_platforms.sort_order,
                          previous_metrics.sort_order,
                          previous_metrics.name,
                          previous_metrics.id
                        limit 1
                      )
                    )
                    order by report_metrics.sort_order, report_metrics.name, report_metrics.id
                  )
                  from public.report_metrics
                  where report_metrics.report_platform_id = report_platforms.id
                ), '[]'::jsonb)
              )
              order by
                report_platforms.sort_order,
                report_platforms.platform_name,
                report_platforms.id
            )
            from public.report_platforms
            where report_platforms.report_id = current_reports.id
          ), '[]'::jsonb),
          'leadSources', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'key', report_lead_sources.slug,
                'name', report_lead_sources.name,
                'slug', report_lead_sources.slug,
                'sortOrder', report_lead_sources.sort_order,
                'metrics', coalesce((
                  select jsonb_agg(
                    jsonb_build_object(
                      'key', report_lead_source_metrics.slug,
                      'name', report_lead_source_metrics.name,
                      'slug', report_lead_source_metrics.slug,
                      'valueType', report_lead_source_metrics.value_type,
                      'performanceDirection', report_lead_source_metrics.performance_direction,
                      'comparisonMode', report_lead_source_metrics.comparison_mode,
                      'decimalPlaces', report_lead_source_metrics.decimal_places,
                      'sortOrder', report_lead_source_metrics.sort_order,
                      'currentValue', report_lead_source_metrics.value,
                      'previousValue', (
                        select previous_metrics.value
                        from public.report_lead_sources as previous_sources
                        join public.report_lead_source_metrics as previous_metrics
                          on previous_metrics.report_lead_source_id = previous_sources.id
                        where previous_sources.report_id = previous_reports.id
                          and (
                            (
                              report_lead_sources.client_lead_source_id is not null
                              and previous_sources.client_lead_source_id = report_lead_sources.client_lead_source_id
                            )
                            or previous_sources.slug = report_lead_sources.slug
                          )
                          and (
                            (
                              report_lead_source_metrics.client_lead_source_metric_id is not null
                              and previous_metrics.client_lead_source_metric_id = report_lead_source_metrics.client_lead_source_metric_id
                            )
                            or previous_metrics.slug = report_lead_source_metrics.slug
                          )
                        order by
                          case
                            when report_lead_source_metrics.client_lead_source_metric_id is not null
                              and previous_metrics.client_lead_source_metric_id = report_lead_source_metrics.client_lead_source_metric_id
                            then 0
                            else 1
                          end,
                          previous_lead_sources.sort_order,
                          previous_metrics.sort_order,
                          previous_metrics.name,
                          previous_metrics.id
                        limit 1
                      )
                    )
                    order by report_lead_source_metrics.sort_order, report_lead_source_metrics.name, report_lead_source_metrics.id
                  )
                  from public.report_lead_source_metrics
                  where report_lead_source_metrics.report_lead_source_id = report_lead_sources.id
                ), '[]'::jsonb)
              )
              order by
                report_lead_sources.sort_order,
                report_lead_sources.name,
                report_lead_sources.id
            )
            from public.report_lead_sources
            where report_lead_sources.report_id = current_reports.id
          ), '[]'::jsonb)
        )
        order by current_reports.period_start, current_reports.id
      ), '[]'::jsonb) as reports
    from current_reports
    left join public.reports as previous_reports
      on previous_reports.client_id = (
        select consolidated_reports.client_id
        from public.consolidated_reports as consolidated_reports
        where consolidated_reports.id = p_consolidated_report_id
      )
      and previous_reports.period_start =
        (current_reports.period_start - interval '1 month')::date
      and (
        previous_reports.status = 'published'
        or (
          current_reports.allow_unpublished_previous_comparison
          and previous_reports.status = 'complete'
        )
      )
  )
  select jsonb_build_object(
    'version', 2,
    'title', consolidated_reports.title,
    'client', jsonb_build_object(
      'name', consolidated_reports.client_name_snapshot,
      'logoPath', consolidated_reports.client_logo_url_snapshot,
      'primaryColor', consolidated_reports.client_primary_color_snapshot,
      'website', consolidated_reports.client_website_snapshot
    ),
    'periodRange', jsonb_build_object(
      'start', period_summary.start_period,
      'end', period_summary.end_period
    ),
    'includedPeriods', period_summary.included_periods,
    'reports', reports_payload.reports
  )
  into v_payload
  from public.consolidated_reports as consolidated_reports
  cross join period_summary
  cross join reports_payload
  where consolidated_reports.id = p_consolidated_report_id;

  if v_payload is null then
    raise exception using errcode = 'P0002', message = 'consolidated_report_not_found';
  end if;

  return v_payload;
end;
$$;

-- Update save_report_values to save values into report_lead_source_metrics
create or replace function public.save_report_values(
  p_report_id uuid,
  p_metrics jsonb,
  p_lead_sources jsonb,
  p_mark_complete boolean default false
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  report_status text;
  metric_total integer;
  metric_filled integer;
  lead_source_total integer;
  lead_source_filled integer;
begin
  if (select auth.uid()) is null then
    raise exception using
      errcode = '42501',
      message = 'authentication_required';
  end if;

  if p_report_id is null then
    raise exception using
      errcode = '22004',
      message = 'report_id_required';
  end if;

  p_metrics := coalesce(p_metrics, '[]'::jsonb);
  p_lead_sources := coalesce(p_lead_sources, '[]'::jsonb);

  if jsonb_typeof(p_metrics) <> 'array'
    or jsonb_typeof(p_lead_sources) <> 'array' then
    raise exception using
      errcode = '22023',
      message = 'report_values_must_be_arrays';
  end if;

  select reports.status
  into report_status
  from public.reports
  where reports.id = p_report_id
  for update;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'report_not_found';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_metrics) as entry(item)
    where jsonb_typeof(entry.item) <> 'object'
      or not (entry.item ? 'id')
      or coalesce(entry.item ->> 'id', '') !~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or not (entry.item ? 'value')
      or coalesce(jsonb_typeof(entry.item -> 'value'), '') not in ('number', 'null')
  ) then
    raise exception using
      errcode = '22023',
      message = 'invalid_metric_payload';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_lead_sources) as entry(item)
    where jsonb_typeof(entry.item) <> 'object'
      or not (entry.item ? 'id')
      or coalesce(entry.item ->> 'id', '') !~*
        '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      or not (entry.item ? 'value')
      or coalesce(jsonb_typeof(entry.item -> 'value'), '') not in ('number', 'null')
  ) then
    raise exception using
      errcode = '22023',
      message = 'invalid_lead_source_payload';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_metrics) as entry(item)
    group by entry.item ->> 'id'
    having count(*) > 1
  ) then
    raise exception using
      errcode = '22023',
      message = 'duplicate_metric_id';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_lead_sources) as entry(item)
    group by entry.item ->> 'id'
    having count(*) > 1
  ) then
    raise exception using
      errcode = '22023',
      message = 'duplicate_lead_source_id';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_metrics) as entry(item)
    left join public.report_metrics
      on report_metrics.id = (entry.item ->> 'id')::uuid
    left join public.report_platforms
      on report_platforms.id = report_metrics.report_platform_id
      and report_platforms.report_id = p_report_id
    where report_platforms.id is null
  ) then
    raise exception using
      errcode = '42501',
      message = 'metric_does_not_belong_to_report';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_lead_sources) as entry(item)
    left join public.report_lead_source_metrics
      on report_lead_source_metrics.id = (entry.item ->> 'id')::uuid
    left join public.report_lead_sources
      on report_lead_sources.id = (entry.item ->> 'id')::uuid
      or report_lead_sources.id = report_lead_source_metrics.report_lead_source_id
    where report_lead_sources.id is null or report_lead_sources.report_id <> p_report_id
  ) then
    raise exception using
      errcode = '42501',
      message = 'lead_source_does_not_belong_to_report';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_metrics) as entry(item)
    join public.report_metrics
      on report_metrics.id = (entry.item ->> 'id')::uuid
    where jsonb_typeof(entry.item -> 'value') = 'number'
      and (
        (entry.item ->> 'value')::numeric in (
          'NaN'::numeric,
          'Infinity'::numeric,
          '-Infinity'::numeric
        )
        or (
          report_metrics.value_type = 'integer'
          and (entry.item ->> 'value')::numeric
            <> trunc((entry.item ->> 'value')::numeric)
        )
      )
  ) then
    raise exception using
      errcode = '22003',
      message = 'invalid_metric_value';
  end if;

  if exists (
    select 1
    from jsonb_array_elements(p_lead_sources) as entry(item)
    left join public.report_lead_source_metrics
      on report_lead_source_metrics.id = (entry.item ->> 'id')::uuid
    where jsonb_typeof(entry.item -> 'value') = 'number'
      and (
        (entry.item ->> 'value')::numeric in (
          'NaN'::numeric,
          'Infinity'::numeric,
          '-Infinity'::numeric
        )
        or (
          coalesce(report_lead_source_metrics.value_type, 'integer') = 'integer'
          and (entry.item ->> 'value')::numeric
            <> trunc((entry.item ->> 'value')::numeric)
        )
      )
  ) then
    raise exception using
      errcode = '22003',
      message = 'invalid_lead_source_value';
  end if;

  update public.report_metrics
  set value = incoming.value
  from (
    select
      (entry.item ->> 'id')::uuid as id,
      (entry.item ->> 'value')::numeric as value
    from jsonb_array_elements(p_metrics) as entry(item)
  ) as incoming
  join public.report_platforms
    on report_platforms.report_id = p_report_id
  where report_metrics.id = incoming.id
    and report_platforms.id = report_metrics.report_platform_id;

  update public.report_lead_source_metrics
  set value = incoming.value
  from (
    select
      (entry.item ->> 'id')::uuid as id,
      (entry.item ->> 'value')::numeric as value
    from jsonb_array_elements(p_lead_sources) as entry(item)
  ) as incoming
  join public.report_lead_sources
    on report_lead_sources.report_id = p_report_id
  where report_lead_source_metrics.id = incoming.id
    and report_lead_source_metrics.report_lead_source_id = report_lead_sources.id;

  update public.report_lead_sources
  set value = incoming.value::integer
  from (
    select
      (entry.item ->> 'id')::uuid as id,
      (entry.item ->> 'value')::numeric as value
    from jsonb_array_elements(p_lead_sources) as entry(item)
  ) as incoming
  where report_lead_sources.id = incoming.id
    and report_lead_sources.report_id = p_report_id;

  if p_mark_complete and report_status <> 'published' then
    update public.reports
    set status = 'complete'
    where reports.id = p_report_id
      and reports.status <> 'published'
    returning reports.status into report_status;
  end if;

  select
    count(*)::integer,
    count(*) filter (where report_metrics.value is not null)::integer
  into metric_total, metric_filled
  from public.report_metrics
  join public.report_platforms
    on report_platforms.id = report_metrics.report_platform_id
  where report_platforms.report_id = p_report_id;

  select
    count(*)::integer,
    count(*) filter (where report_lead_source_metrics.value is not null)::integer
  into lead_source_total, lead_source_filled
  from public.report_lead_source_metrics
  join public.report_lead_sources
    on report_lead_sources.id = report_lead_source_metrics.report_lead_source_id
  where report_lead_sources.report_id = p_report_id;

  if lead_source_total = 0 then
    select
      count(*)::integer,
      count(*) filter (where report_lead_sources.value is not null)::integer
    into lead_source_total, lead_source_filled
    from public.report_lead_sources
    where report_lead_sources.report_id = p_report_id;
  end if;

  return jsonb_build_object(
    'status', report_status,
    'metricTotal', metric_total,
    'metricFilled', metric_filled,
    'leadSourceTotal', lead_source_total,
    'leadSourceFilled', lead_source_filled
  );
end;
$$;
