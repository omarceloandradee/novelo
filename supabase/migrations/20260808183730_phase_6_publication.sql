alter table public.reports
  add column client_name_snapshot text,
  add column client_logo_url_snapshot text,
  add column client_primary_color_snapshot text,
  add column client_website_snapshot text;

update public.reports as reports
set
  client_name_snapshot = clients.name,
  client_logo_url_snapshot = clients.logo_url,
  client_primary_color_snapshot = clients.primary_color,
  client_website_snapshot = clients.website
from public.clients as clients
where clients.id = reports.client_id;

alter table public.reports
  alter column client_name_snapshot set not null,
  add constraint reports_client_name_snapshot_not_blank
    check (btrim(client_name_snapshot) <> ''),
  add constraint reports_client_primary_color_snapshot_check
    check (
      client_primary_color_snapshot is null
      or client_primary_color_snapshot ~ '^#[0-9A-Fa-f]{6}$'
    );

create table public.report_public_links (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  token text not null,
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint report_public_links_report_unique unique (report_id),
  constraint report_public_links_token_unique unique (token),
  constraint report_public_links_token_format_check check (
    token ~ '^[A-Za-z0-9_-]{43,128}$'
  ),
  constraint report_public_links_revocation_check check (
    is_active or revoked_at is not null
  )
);

create trigger report_public_links_set_updated_at
before update on public.report_public_links
for each row execute function public.set_updated_at();

alter table public.report_public_links enable row level security;

revoke all on table public.report_public_links from public, anon;
grant select, insert, update, delete
  on table public.report_public_links
  to authenticated;

create policy "Authenticated users can manage report public links"
on public.report_public_links
for all
to authenticated
using (true)
with check (true);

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

revoke all on function public.create_monthly_report(uuid, date)
from public, anon;
grant execute on function public.create_monthly_report(uuid, date)
to authenticated;

create or replace function public.publish_report(
  p_report_id uuid,
  p_token text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_status text;
  public_link public.report_public_links%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '42501', message = 'authentication_required';
  end if;

  if p_report_id is null or p_token is null
    or p_token !~ '^[A-Za-z0-9_-]{43,128}$' then
    raise exception using errcode = '22023', message = 'invalid_publish_request';
  end if;

  select reports.status
  into current_status
  from public.reports as reports
  where reports.id = p_report_id
  for update;

  if current_status is null then
    raise exception using errcode = 'P0002', message = 'report_not_found';
  end if;

  if current_status <> 'complete' then
    raise exception using errcode = '22023', message = 'report_must_be_complete';
  end if;

  insert into public.report_public_links (
    report_id,
    token,
    is_active,
    expires_at,
    revoked_at
  )
  values (p_report_id, p_token, true, null, null)
  on conflict (report_id) do update
  set
    is_active = true,
    revoked_at = null,
    expires_at = null
  returning * into public_link;

  update public.reports
  set status = 'published'
  where reports.id = p_report_id;

  return jsonb_build_object(
    'token', public_link.token,
    'isActive', public_link.is_active
  );
end;
$$;

create or replace function public.unpublish_report(p_report_id uuid)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_status text;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '42501', message = 'authentication_required';
  end if;

  select reports.status
  into current_status
  from public.reports as reports
  where reports.id = p_report_id
  for update;

  if current_status is null then
    raise exception using errcode = 'P0002', message = 'report_not_found';
  end if;

  if current_status <> 'published' then
    raise exception using errcode = '22023', message = 'report_not_published';
  end if;

  update public.report_public_links
  set
    is_active = false,
    revoked_at = now()
  where report_public_links.report_id = p_report_id
    and report_public_links.is_active = true;

  if not found then
    raise exception using errcode = 'P0002', message = 'public_link_not_found';
  end if;

  update public.reports
  set status = 'complete'
  where reports.id = p_report_id;

  return jsonb_build_object('status', 'complete');
end;
$$;

create or replace function public.regenerate_report_public_link(
  p_report_id uuid,
  p_token text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  current_status text;
  public_link public.report_public_links%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '42501', message = 'authentication_required';
  end if;

  if p_report_id is null or p_token is null
    or p_token !~ '^[A-Za-z0-9_-]{43,128}$' then
    raise exception using errcode = '22023', message = 'invalid_regeneration_request';
  end if;

  select reports.status
  into current_status
  from public.reports as reports
  where reports.id = p_report_id
  for update;

  if current_status is null then
    raise exception using errcode = 'P0002', message = 'report_not_found';
  end if;

  if current_status <> 'published' then
    raise exception using errcode = '22023', message = 'report_not_published';
  end if;

  update public.report_public_links
  set
    token = p_token,
    is_active = true,
    expires_at = null,
    revoked_at = null
  where report_public_links.report_id = p_report_id
    and report_public_links.is_active = true
  returning * into public_link;

  if public_link.id is null then
    raise exception using errcode = 'P0002', message = 'public_link_not_found';
  end if;

  return jsonb_build_object(
    'token', public_link.token,
    'isActive', public_link.is_active
  );
end;
$$;

revoke all on function public.publish_report(uuid, text)
from public, anon;
revoke all on function public.unpublish_report(uuid)
from public, anon;
revoke all on function public.regenerate_report_public_link(uuid, text)
from public, anon;
grant execute on function public.publish_report(uuid, text)
to authenticated;
grant execute on function public.unpublish_report(uuid)
to authenticated;
grant execute on function public.regenerate_report_public_link(uuid, text)
to authenticated;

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
    and reports.period_start = previous_period_start;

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
          'currentValue', report_lead_sources.value,
          'previousValue', (
            select previous_sources.value
            from public.report_lead_sources as previous_sources
            where previous_sources.report_id = previous_report_id
              and (
                (
                  report_lead_sources.client_lead_source_id is not null
                  and previous_sources.client_lead_source_id = report_lead_sources.client_lead_source_id
                )
                or previous_sources.slug = report_lead_sources.slug
              )
            order by
              case
                when report_lead_sources.client_lead_source_id is not null
                  and previous_sources.client_lead_source_id = report_lead_sources.client_lead_source_id
                then 0
                else 1
              end
            limit 1
          )
        )
        order by report_lead_sources.sort_order, report_lead_sources.name
      )
      from public.report_lead_sources
      where report_lead_sources.report_id = current_report.id
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_public_report_payload(text)
from public, authenticated;
grant execute on function public.get_public_report_payload(text)
to anon;
