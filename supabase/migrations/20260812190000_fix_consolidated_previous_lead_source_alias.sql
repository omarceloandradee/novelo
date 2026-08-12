-- Fix previous lead source table alias in private.build_consolidated_published_payload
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
                          previous_sources.sort_order,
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
