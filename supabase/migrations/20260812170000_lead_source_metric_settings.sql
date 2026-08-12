-- Add metric formatting and performance direction columns to lead sources.
-- Allows each lead source to be configured with its own value type, performance direction, comparison mode, and decimal places.

alter table public.client_lead_sources
  add column value_type text not null default 'integer',
  add column performance_direction text not null default 'higher_is_better',
  add column comparison_mode text not null default 'percentage',
  add column decimal_places integer not null default 0,
  add constraint client_lead_sources_value_type_check check (
    value_type in ('integer', 'number', 'decimal', 'percentage', 'currency')
  ),
  add constraint client_lead_sources_performance_direction_check check (
    performance_direction in ('higher_is_better', 'lower_is_better', 'neutral')
  ),
  add constraint client_lead_sources_comparison_mode_check check (
    comparison_mode in ('percentage', 'absolute', 'none')
  ),
  add constraint client_lead_sources_decimal_places_check check (
    decimal_places between 0 and 6
  );

alter table public.report_lead_sources
  add column value_type text not null default 'integer',
  add column performance_direction text not null default 'higher_is_better',
  add column comparison_mode text not null default 'percentage',
  add column decimal_places integer not null default 0,
  add constraint report_lead_sources_value_type_check check (
    value_type in ('integer', 'number', 'decimal', 'percentage', 'currency')
  ),
  add constraint report_lead_sources_performance_direction_check check (
    performance_direction in ('higher_is_better', 'lower_is_better', 'neutral')
  ),
  add constraint report_lead_sources_comparison_mode_check check (
    comparison_mode in ('percentage', 'absolute', 'none')
  ),
  add constraint report_lead_sources_decimal_places_check check (
    decimal_places between 0 and 6
  );

-- Update create_monthly_report to snapshot metric settings into report_lead_sources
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
  order by client_lead_sources.sort_order, client_lead_sources.name;

  return new_report_id;
end;
$$;

-- Update get_public_report_payload to export metric formatting for lead sources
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
          'valueType', report_lead_sources.value_type,
          'performanceDirection', report_lead_sources.performance_direction,
          'comparisonMode', report_lead_sources.comparison_mode,
          'decimalPlaces', report_lead_sources.decimal_places,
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

-- Update private.build_consolidated_published_payload to export metric formatting for lead sources in consolidated reports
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
                'valueType', report_lead_sources.value_type,
                'performanceDirection', report_lead_sources.performance_direction,
                'comparisonMode', report_lead_sources.comparison_mode,
                'decimalPlaces', report_lead_sources.decimal_places,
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
