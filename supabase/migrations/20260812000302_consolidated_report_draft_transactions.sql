create or replace function public.create_consolidated_report_draft(
  p_client_id uuid,
  p_title text,
  p_report_ids uuid[]
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_client public.clients%rowtype;
  v_consolidated_report_id uuid;
  v_title text;
  v_unique_report_count integer;
  v_found_report_count integer;
  v_eligible_report_count integer;
begin
  if (select auth.uid()) is null
    or not (select private.is_active_app_user()) then
    raise exception 'not authorized';
  end if;

  v_title := btrim(p_title);

  if v_title is null or char_length(v_title) = 0 then
    raise exception 'title is required';
  end if;

  if char_length(v_title) > 160 then
    raise exception 'title must not exceed 160 characters';
  end if;

  if p_report_ids is null or cardinality(p_report_ids) < 2 then
    raise exception 'at least two reports are required';
  end if;

  if array_position(p_report_ids, null) is not null then
    raise exception 'report ids must not contain null values';
  end if;

  select count(*)::integer
  into v_unique_report_count
  from (
    select distinct selected_report_ids.report_id
    from unnest(p_report_ids) as selected_report_ids(report_id)
  ) as unique_report_ids;

  if v_unique_report_count <> cardinality(p_report_ids) then
    raise exception 'report ids must be unique';
  end if;

  select clients.*
  into v_client
  from public.clients as clients
  where clients.id = p_client_id
    and clients.is_active = true
  for update;

  if not found then
    raise exception 'client not found or inactive';
  end if;

  with selected_report_ids as materialized (
    select distinct input.report_id
    from unnest(p_report_ids) as input(report_id)
  ), locked_reports as materialized (
    select reports.id, reports.client_id, reports.status
    from public.reports as reports
    inner join selected_report_ids on selected_report_ids.report_id = reports.id
    order by reports.id
    for update of reports
  )
  select
    count(*)::integer,
    count(*) filter (
      where locked_reports.client_id = p_client_id
        and locked_reports.status = 'published'
    )::integer
  into v_found_report_count, v_eligible_report_count
  from locked_reports;

  if v_found_report_count <> v_unique_report_count
    or v_eligible_report_count <> v_unique_report_count then
    raise exception 'reports must exist, belong to the selected client, and be published';
  end if;

  insert into public.consolidated_reports (
    client_id,
    title,
    status,
    client_name_snapshot,
    client_logo_url_snapshot,
    client_primary_color_snapshot,
    client_website_snapshot
  )
  values (
    p_client_id,
    v_title,
    'draft',
    v_client.name,
    v_client.logo_url,
    v_client.primary_color,
    v_client.website
  )
  returning id into v_consolidated_report_id;

  insert into public.consolidated_report_items (
    consolidated_report_id,
    report_id,
    client_id
  )
  select
    v_consolidated_report_id,
    selected_report_ids.report_id,
    p_client_id
  from (
    select distinct input.report_id
    from unnest(p_report_ids) as input(report_id)
  ) as selected_report_ids;

  return v_consolidated_report_id;
end;
$$;

create or replace function public.update_consolidated_report_draft(
  p_consolidated_report_id uuid,
  p_title text,
  p_report_ids uuid[]
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_consolidated_report public.consolidated_reports%rowtype;
  v_title text;
  v_unique_report_count integer;
  v_found_report_count integer;
  v_eligible_report_count integer;
begin
  if (select auth.uid()) is null
    or not (select private.is_active_app_user()) then
    raise exception 'not authorized';
  end if;

  v_title := btrim(p_title);

  if v_title is null or char_length(v_title) = 0 then
    raise exception 'title is required';
  end if;

  if char_length(v_title) > 160 then
    raise exception 'title must not exceed 160 characters';
  end if;

  if p_report_ids is null or cardinality(p_report_ids) < 2 then
    raise exception 'at least two reports are required';
  end if;

  if array_position(p_report_ids, null) is not null then
    raise exception 'report ids must not contain null values';
  end if;

  select count(*)::integer
  into v_unique_report_count
  from (
    select distinct selected_report_ids.report_id
    from unnest(p_report_ids) as selected_report_ids(report_id)
  ) as unique_report_ids;

  if v_unique_report_count <> cardinality(p_report_ids) then
    raise exception 'report ids must be unique';
  end if;

  select consolidated_reports.*
  into v_consolidated_report
  from public.consolidated_reports as consolidated_reports
  where consolidated_reports.id = p_consolidated_report_id
  for update;

  if not found then
    raise exception 'consolidated report not found';
  end if;

  if v_consolidated_report.status <> 'draft' then
    raise exception 'only draft consolidated reports can be updated';
  end if;

  with selected_report_ids as materialized (
    select distinct input.report_id
    from unnest(p_report_ids) as input(report_id)
  ), locked_reports as materialized (
    select reports.id, reports.client_id, reports.status
    from public.reports as reports
    inner join selected_report_ids on selected_report_ids.report_id = reports.id
    order by reports.id
    for update of reports
  )
  select
    count(*)::integer,
    count(*) filter (
      where locked_reports.client_id = v_consolidated_report.client_id
        and locked_reports.status = 'published'
    )::integer
  into v_found_report_count, v_eligible_report_count
  from locked_reports;

  if v_found_report_count <> v_unique_report_count
    or v_eligible_report_count <> v_unique_report_count then
    raise exception 'reports must exist, belong to the consolidated client, and be published';
  end if;

  update public.consolidated_reports
  set title = v_title
  where id = v_consolidated_report.id;

  delete from public.consolidated_report_items
  where consolidated_report_id = v_consolidated_report.id;

  insert into public.consolidated_report_items (
    consolidated_report_id,
    report_id,
    client_id
  )
  select
    v_consolidated_report.id,
    selected_report_ids.report_id,
    v_consolidated_report.client_id
  from (
    select distinct input.report_id
    from unnest(p_report_ids) as input(report_id)
  ) as selected_report_ids;

  return v_consolidated_report.id;
end;
$$;

revoke all on function public.create_consolidated_report_draft(uuid, text, uuid[])
from public, anon;
grant execute on function public.create_consolidated_report_draft(uuid, text, uuid[])
to authenticated;

revoke all on function public.update_consolidated_report_draft(uuid, text, uuid[])
from public, anon;
grant execute on function public.update_consolidated_report_draft(uuid, text, uuid[])
to authenticated;
