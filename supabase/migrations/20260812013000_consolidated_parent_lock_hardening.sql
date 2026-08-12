-- Parent rows are the mandatory serialization boundary for child report data.
-- All functions run as the invoking role and only lock parents where
-- authenticated already has SELECT + UPDATE privileges.

create function private.enforce_consolidated_item_parent_lock()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_parent_id uuid;
  v_parent_ids uuid[];
begin
  if tg_op = 'INSERT' then
    v_parent_ids := array[new.consolidated_report_id];
  elsif tg_op = 'DELETE' then
    v_parent_ids := array[old.consolidated_report_id];
  else
    v_parent_ids := array[
      old.consolidated_report_id,
      new.consolidated_report_id
    ];
  end if;

  for v_parent_id in
    select distinct parent_ids.id
    from unnest(v_parent_ids) as parent_ids(id)
    where parent_ids.id is not null
    order by parent_ids.id asc
  loop
    perform 1
    from public.consolidated_reports as consolidated_reports
    where consolidated_reports.id = v_parent_id
    for update;

    if not found and tg_op <> 'DELETE' then
      raise exception 'consolidated report parent not found';
    end if;
  end loop;

  if tg_op = 'DELETE' then
    -- Immediate FKs make a missing parent possible here only while its
    -- ON DELETE CASCADE is removing this item in the same transaction.
    return old;
  end if;

  return new;
end;
$$;

create function private.enforce_report_platform_parent_lock()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_parent_id uuid;
  v_parent_ids uuid[];
begin
  if tg_op = 'INSERT' then
    v_parent_ids := array[new.report_id];
  elsif tg_op = 'DELETE' then
    v_parent_ids := array[old.report_id];
  else
    v_parent_ids := array[old.report_id, new.report_id];
  end if;

  for v_parent_id in
    select distinct parent_ids.id
    from unnest(v_parent_ids) as parent_ids(id)
    where parent_ids.id is not null
    order by parent_ids.id asc
  loop
    perform 1
    from public.reports as reports
    where reports.id = v_parent_id
    for update;

    if not found and tg_op <> 'DELETE' then
      raise exception 'report parent not found';
    end if;
  end loop;

  if tg_op = 'DELETE' then
    -- A missing report is allowed only for the immediate FK cascade caused
    -- by deleting that report in this transaction.
    return old;
  end if;

  return new;
end;
$$;

create function private.enforce_report_metric_parent_lock()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_platform_id uuid;
  v_report_id uuid;
  v_platform_ids uuid[];
  v_report_ids uuid[] := '{}';
  v_locked_report_id uuid;
begin
  if tg_op = 'INSERT' then
    v_platform_ids := array[new.report_platform_id];
  elsif tg_op = 'DELETE' then
    v_platform_ids := array[old.report_platform_id];
  else
    v_platform_ids := array[old.report_platform_id, new.report_platform_id];
  end if;

  for v_platform_id in
    select distinct platform_ids.id
    from unnest(v_platform_ids) as platform_ids(id)
    where platform_ids.id is not null
    order by platform_ids.id asc
  loop
    select report_platforms.report_id
    into v_report_id
    from public.report_platforms as report_platforms
    where report_platforms.id = v_platform_id;

    if not found then
      if tg_op = 'DELETE' then
        continue;
      end if;

      raise exception 'report platform parent not found';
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

  -- Re-resolve after the parent locks. If a report_platform was moved while
  -- this trigger was waiting, retry rather than mutating under a stale parent.
  if tg_op <> 'DELETE' then
    for v_platform_id in
      select distinct platform_ids.id
      from unnest(v_platform_ids) as platform_ids(id)
      where platform_ids.id is not null
      order by platform_ids.id asc
    loop
      select report_platforms.report_id
      into v_report_id
      from public.report_platforms as report_platforms
      where report_platforms.id = v_platform_id;

      if not found or not (v_report_id = any(v_report_ids)) then
        raise exception 'report platform parent changed concurrently; retry';
      end if;
    end loop;
  end if;

  if tg_op = 'DELETE' then
    -- A missing platform is allowed only while its ON DELETE CASCADE removes
    -- metrics in the same transaction.
    return old;
  end if;

  return new;
end;
$$;

create function private.enforce_report_lead_source_parent_lock()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_parent_id uuid;
  v_parent_ids uuid[];
begin
  if tg_op = 'INSERT' then
    v_parent_ids := array[new.report_id];
  elsif tg_op = 'DELETE' then
    v_parent_ids := array[old.report_id];
  else
    v_parent_ids := array[old.report_id, new.report_id];
  end if;

  for v_parent_id in
    select distinct parent_ids.id
    from unnest(v_parent_ids) as parent_ids(id)
    where parent_ids.id is not null
    order by parent_ids.id asc
  loop
    perform 1
    from public.reports as reports
    where reports.id = v_parent_id
    for update;

    if not found and tg_op <> 'DELETE' then
      raise exception 'report parent not found';
    end if;
  end loop;

  if tg_op = 'DELETE' then
    -- A missing report is allowed only for the immediate FK cascade caused
    -- by deleting that report in this transaction.
    return old;
  end if;

  return new;
end;
$$;

create trigger consolidated_report_items_enforce_parent_lock
before insert or update or delete on public.consolidated_report_items
for each row
execute function private.enforce_consolidated_item_parent_lock();

create trigger report_platforms_enforce_parent_lock
before insert or update or delete on public.report_platforms
for each row
execute function private.enforce_report_platform_parent_lock();

create trigger report_metrics_enforce_parent_lock
before insert or update or delete on public.report_metrics
for each row
execute function private.enforce_report_metric_parent_lock();

create trigger report_lead_sources_enforce_parent_lock
before insert or update or delete on public.report_lead_sources
for each row
execute function private.enforce_report_lead_source_parent_lock();

revoke all on function private.enforce_consolidated_item_parent_lock()
from public, anon, authenticated;
revoke all on function private.enforce_report_platform_parent_lock()
from public, anon, authenticated;
revoke all on function private.enforce_report_metric_parent_lock()
from public, anon, authenticated;
revoke all on function private.enforce_report_lead_source_parent_lock()
from public, anon, authenticated;
