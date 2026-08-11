alter table public.reports
  add column allow_unpublished_previous_comparison boolean not null default false;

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
    and public_links.revoked_at is null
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
