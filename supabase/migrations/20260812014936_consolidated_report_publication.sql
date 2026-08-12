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
                'currentValue', report_lead_sources.value,
                'previousValue', (
                  select previous_lead_sources.value
                  from public.report_lead_sources as previous_lead_sources
                  where previous_lead_sources.report_id = previous_reports.id
                    and (
                      (
                        report_lead_sources.client_lead_source_id is not null
                        and previous_lead_sources.client_lead_source_id = report_lead_sources.client_lead_source_id
                      )
                      or previous_lead_sources.slug = report_lead_sources.slug
                    )
                  order by
                    case
                      when report_lead_sources.client_lead_source_id is not null
                        and previous_lead_sources.client_lead_source_id = report_lead_sources.client_lead_source_id
                      then 0
                      else 1
                    end,
                    previous_lead_sources.sort_order,
                    previous_lead_sources.name,
                    previous_lead_sources.id
                  limit 1
                )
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
    'version', 1,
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

create or replace function public.publish_consolidated_report(
  p_consolidated_report_id uuid,
  p_token text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_consolidated_report public.consolidated_reports%rowtype;
  v_client public.clients%rowtype;
  v_item_count integer;
  v_current_report_count integer;
  v_published_current_report_count integer;
  v_current_report_ids uuid[];
  v_payload jsonb;
  v_public_link public.consolidated_report_public_links%rowtype;
  v_published_at timestamptz := now();
begin
  if (select auth.uid()) is null
    or not (select private.is_active_app_user()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  if p_consolidated_report_id is null or p_token is null
    or p_token !~ '^[A-Za-z0-9_-]{43,128}$' then
    raise exception using errcode = '22023', message = 'invalid_publish_request';
  end if;

  select consolidated_reports.*
  into v_consolidated_report
  from public.consolidated_reports as consolidated_reports
  where consolidated_reports.id = p_consolidated_report_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'consolidated_report_not_found';
  end if;

  if v_consolidated_report.status <> 'draft' then
    raise exception using errcode = '22023', message = 'consolidated_report_must_be_draft';
  end if;

  select public_links.*
  into v_public_link
  from public.consolidated_report_public_links as public_links
  where public_links.consolidated_report_id = v_consolidated_report.id
  for update;

  if found and v_public_link.token = p_token then
    raise exception using errcode = '22023', message = 'new_public_token_required';
  end if;

  select clients.*
  into v_client
  from public.clients as clients
  where clients.id = v_consolidated_report.client_id
    and clients.is_active = true
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'client_not_found_or_inactive';
  end if;

  select count(*)::integer,
    array_agg(items.report_id order by items.report_id)
  into v_item_count, v_current_report_ids
  from public.consolidated_report_items as items
  where items.consolidated_report_id = v_consolidated_report.id;

  if v_item_count < 2 then
    raise exception using errcode = '22023', message = 'at_least_two_reports_are_required';
  end if;

  -- 20260812013000_consolidated_parent_lock_hardening makes the parent rows
  -- below the mandatory mutexes for all child DML. Lock the selected reports
  -- and every prior-period candidate once, in UUID order, before reading the
  -- child rows used to build the immutable snapshot.
  perform 1
  from public.reports as reports
  join (
    select distinct candidate_reports.id
    from public.reports as candidate_reports
    where candidate_reports.id = any(v_current_report_ids)
      or (
        candidate_reports.client_id = v_consolidated_report.client_id
        and candidate_reports.period_start in (
          select (current_reports.period_start - interval '1 month')::date
          from public.reports as current_reports
          where current_reports.id = any(v_current_report_ids)
        )
      )
  ) as report_ids_to_lock
    on report_ids_to_lock.id = reports.id
  order by reports.id asc
  for update of reports;

  select
    count(*)::integer,
    count(*) filter (
      where reports.client_id = v_consolidated_report.client_id
        and reports.status = 'published'
    )::integer
  into v_current_report_count, v_published_current_report_count
  from public.reports as reports
  join public.consolidated_report_items as items
    on items.report_id = reports.id
  where items.consolidated_report_id = v_consolidated_report.id;

  if v_current_report_count <> v_item_count
    or v_published_current_report_count <> v_item_count then
    raise exception using errcode = '22023', message = 'consolidated_items_must_belong_to_the_client_and_be_published';
  end if;

  -- Do not lock child rows directly. The hardening migration above guarantees
  -- any INSERT, UPDATE, or DELETE of an item/platform/metric/lead source first
  -- acquires its consolidated-report or report parent lock, so these reads are
  -- stable for the remainder of this transaction. The builder re-evaluates
  -- previous-report status and the locked current-report toggle; draft prior
  -- reports therefore never participate in the frozen comparison.

  update public.consolidated_reports
  set
    client_name_snapshot = v_client.name,
    client_logo_url_snapshot = v_client.logo_url,
    client_primary_color_snapshot = v_client.primary_color,
    client_website_snapshot = v_client.website
  where id = v_consolidated_report.id;

  v_payload := private.build_consolidated_published_payload(
    v_consolidated_report.id
  );

  update public.consolidated_reports
  set
    status = 'published',
    published_payload = v_payload,
    published_at = v_published_at
  where id = v_consolidated_report.id;

  insert into public.consolidated_report_public_links (
    consolidated_report_id,
    token,
    is_active,
    expires_at,
    revoked_at
  )
  values (v_consolidated_report.id, p_token, true, null, null)
  on conflict (consolidated_report_id) do update
  set
    token = excluded.token,
    is_active = true,
    expires_at = null,
    revoked_at = null
  returning * into v_public_link;

  return jsonb_build_object(
    'token', v_public_link.token,
    'publishedAt', v_published_at
  );
end;
$$;

create or replace function public.unpublish_consolidated_report(
  p_consolidated_report_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_consolidated_report public.consolidated_reports%rowtype;
  v_public_link public.consolidated_report_public_links%rowtype;
begin
  if (select auth.uid()) is null
    or not (select private.is_active_app_user()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  if p_consolidated_report_id is null then
    raise exception using errcode = '22004', message = 'consolidated_report_id_required';
  end if;

  select consolidated_reports.*
  into v_consolidated_report
  from public.consolidated_reports as consolidated_reports
  where consolidated_reports.id = p_consolidated_report_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'consolidated_report_not_found';
  end if;

  if v_consolidated_report.status <> 'published' then
    raise exception using errcode = '22023', message = 'consolidated_report_not_published';
  end if;

  select public_links.*
  into v_public_link
  from public.consolidated_report_public_links as public_links
  where public_links.consolidated_report_id = v_consolidated_report.id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'consolidated_public_link_not_found';
  end if;

  update public.consolidated_report_public_links
  set
    is_active = false,
    revoked_at = now()
  where id = v_public_link.id;

  update public.consolidated_reports
  set
    status = 'draft',
    published_payload = null,
    published_at = null
  where id = v_consolidated_report.id;

  return jsonb_build_object('status', 'draft');
end;
$$;

create or replace function public.regenerate_consolidated_report_public_link(
  p_consolidated_report_id uuid,
  p_token text
)
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_consolidated_report public.consolidated_reports%rowtype;
  v_public_link public.consolidated_report_public_links%rowtype;
begin
  if (select auth.uid()) is null
    or not (select private.is_active_app_user()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  if p_consolidated_report_id is null or p_token is null
    or p_token !~ '^[A-Za-z0-9_-]{43,128}$' then
    raise exception using errcode = '22023', message = 'invalid_regeneration_request';
  end if;

  select consolidated_reports.*
  into v_consolidated_report
  from public.consolidated_reports as consolidated_reports
  where consolidated_reports.id = p_consolidated_report_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'consolidated_report_not_found';
  end if;

  if v_consolidated_report.status <> 'published'
    or v_consolidated_report.published_payload is null then
    raise exception using errcode = '22023', message = 'consolidated_report_not_published';
  end if;

  select public_links.*
  into v_public_link
  from public.consolidated_report_public_links as public_links
  where public_links.consolidated_report_id = v_consolidated_report.id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'consolidated_public_link_not_found';
  end if;

  if v_public_link.token = p_token then
    raise exception using errcode = '22023', message = 'new_public_token_required';
  end if;

  update public.consolidated_report_public_links
  set
    token = p_token,
    is_active = true,
    expires_at = null,
    revoked_at = null
  where id = v_public_link.id
  returning * into v_public_link;

  return jsonb_build_object(
    'token', v_public_link.token,
    'isActive', v_public_link.is_active
  );
end;
$$;

revoke all on function private.build_consolidated_published_payload(uuid)
from public, anon, authenticated;
grant execute on function private.build_consolidated_published_payload(uuid)
to authenticated;

revoke all on function public.publish_consolidated_report(uuid, text)
from public, anon;
grant execute on function public.publish_consolidated_report(uuid, text)
to authenticated;

revoke all on function public.unpublish_consolidated_report(uuid)
from public, anon;
grant execute on function public.unpublish_consolidated_report(uuid)
to authenticated;

revoke all on function public.regenerate_consolidated_report_public_link(uuid, text)
from public, anon;
grant execute on function public.regenerate_consolidated_report_public_link(uuid, text)
to authenticated;
