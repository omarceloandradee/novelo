alter table public.report_metrics
add constraint report_metrics_value_finite_check check (
  value is null
  or value not in ('NaN'::numeric, 'Infinity'::numeric, '-Infinity'::numeric)
);

alter table public.report_lead_sources
add constraint report_lead_sources_value_nonnegative_check check (
  value is null or value >= 0
);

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
    left join public.report_lead_sources
      on report_lead_sources.id = (entry.item ->> 'id')::uuid
      and report_lead_sources.report_id = p_report_id
    where report_lead_sources.id is null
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
    where jsonb_typeof(entry.item -> 'value') = 'number'
      and (
        (entry.item ->> 'value')::numeric < 0
        or (entry.item ->> 'value')::numeric
          <> trunc((entry.item ->> 'value')::numeric)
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

  update public.report_lead_sources
  set value = incoming.value
  from (
    select
      (entry.item ->> 'id')::uuid as id,
      (entry.item ->> 'value')::integer as value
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
    count(*) filter (where report_lead_sources.value is not null)::integer
  into lead_source_total, lead_source_filled
  from public.report_lead_sources
  where report_lead_sources.report_id = p_report_id;

  return jsonb_build_object(
    'status', report_status,
    'metricTotal', metric_total,
    'metricFilled', metric_filled,
    'leadSourceTotal', lead_source_total,
    'leadSourceFilled', lead_source_filled
  );
end;
$$;

comment on function public.save_report_values(uuid, jsonb, jsonb, boolean) is
  'Atomically validates and saves report snapshot values and can mark the report complete.';

revoke all on function public.save_report_values(uuid, jsonb, jsonb, boolean)
from public, anon;
grant execute on function public.save_report_values(uuid, jsonb, jsonb, boolean)
to authenticated;
