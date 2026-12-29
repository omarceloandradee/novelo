-- Tie report configuration references to the report's owning client and close
-- the direct-table RLS gap on lead-source metrics.

-- Hold writers off the audited relationship graph until the new constraints
-- and triggers are installed. The composite foreign keys below also serialize
-- ordinary concurrent inserts and ownership changes after this migration.
lock table
  public.reports,
  public.client_platforms,
  public.client_metrics,
  public.client_lead_sources,
  public.client_lead_source_metrics,
  public.report_platforms,
  public.report_metrics,
  public.report_lead_sources,
  public.report_lead_source_metrics
in share row exclusive mode;

-- Do not silently normalize an existing cross-owner relationship. Abort with
-- counts and sample row IDs so an operator can inspect any legacy mismatch.
do $$
declare
  v_mismatches text := '';
  v_count bigint;
  v_examples text;
begin
  select count(*)
  into v_count
  from public.report_platforms as report_platforms
  join public.reports as reports
    on reports.id = report_platforms.report_id
  join public.client_platforms as client_platforms
    on client_platforms.id = report_platforms.client_platform_id
  where report_platforms.client_platform_id is not null
    and client_platforms.client_id is distinct from reports.client_id;
  select string_agg(mismatches.id::text, ', ' order by mismatches.id)
  into v_examples
  from (
    select report_platforms.id
    from public.report_platforms as report_platforms
    join public.reports as reports
      on reports.id = report_platforms.report_id
    join public.client_platforms as client_platforms
      on client_platforms.id = report_platforms.client_platform_id
    where report_platforms.client_platform_id is not null
      and client_platforms.client_id is distinct from reports.client_id
    order by report_platforms.id
    limit 20
  ) as mismatches;
  if v_count > 0 then
    v_mismatches := v_mismatches || format(
      ' report_platforms: %s rows (sample IDs: %s);', v_count, v_examples
    );
  end if;

  select count(*)
  into v_count
  from public.report_metrics as report_metrics
  join public.report_platforms as report_platforms
    on report_platforms.id = report_metrics.report_platform_id
  join public.client_metrics as client_metrics
    on client_metrics.id = report_metrics.client_metric_id
  where report_metrics.client_metric_id is not null
    and client_metrics.client_platform_id is distinct from report_platforms.client_platform_id;
  select string_agg(mismatches.id::text, ', ' order by mismatches.id)
  into v_examples
  from (
    select report_metrics.id
    from public.report_metrics as report_metrics
    join public.report_platforms as report_platforms
      on report_platforms.id = report_metrics.report_platform_id
    join public.client_metrics as client_metrics
      on client_metrics.id = report_metrics.client_metric_id
    where report_metrics.client_metric_id is not null
      and client_metrics.client_platform_id is distinct from report_platforms.client_platform_id
    order by report_metrics.id
    limit 20
  ) as mismatches;
  if v_count > 0 then
    v_mismatches := v_mismatches || format(
      ' report_metrics: %s rows (sample IDs: %s);', v_count, v_examples
    );
  end if;

  select count(*)
  into v_count
  from public.report_lead_sources as report_lead_sources
  join public.reports as reports
    on reports.id = report_lead_sources.report_id
  join public.client_lead_sources as client_lead_sources
    on client_lead_sources.id = report_lead_sources.client_lead_source_id
  where report_lead_sources.client_lead_source_id is not null
    and client_lead_sources.client_id is distinct from reports.client_id;
  select string_agg(mismatches.id::text, ', ' order by mismatches.id)
  into v_examples
  from (
    select report_lead_sources.id
    from public.report_lead_sources as report_lead_sources
    join public.reports as reports
      on reports.id = report_lead_sources.report_id
    join public.client_lead_sources as client_lead_sources
      on client_lead_sources.id = report_lead_sources.client_lead_source_id
    where report_lead_sources.client_lead_source_id is not null
      and client_lead_sources.client_id is distinct from reports.client_id
    order by report_lead_sources.id
    limit 20
  ) as mismatches;
  if v_count > 0 then
    v_mismatches := v_mismatches || format(
      ' report_lead_sources: %s rows (sample IDs: %s);', v_count, v_examples
    );
  end if;

  select count(*)
  into v_count
  from public.report_lead_source_metrics as report_lead_source_metrics
  join public.report_lead_sources as report_lead_sources
    on report_lead_sources.id = report_lead_source_metrics.report_lead_source_id
  join public.client_lead_source_metrics as client_lead_source_metrics
    on client_lead_source_metrics.id = report_lead_source_metrics.client_lead_source_metric_id
  where report_lead_source_metrics.client_lead_source_metric_id is not null
    and client_lead_source_metrics.client_lead_source_id
      is distinct from report_lead_sources.client_lead_source_id;
  select string_agg(mismatches.id::text, ', ' order by mismatches.id)
  into v_examples
  from (
    select report_lead_source_metrics.id
    from public.report_lead_source_metrics as report_lead_source_metrics
    join public.report_lead_sources as report_lead_sources
      on report_lead_sources.id = report_lead_source_metrics.report_lead_source_id
    join public.client_lead_source_metrics as client_lead_source_metrics
      on client_lead_source_metrics.id = report_lead_source_metrics.client_lead_source_metric_id
    where report_lead_source_metrics.client_lead_source_metric_id is not null
      and client_lead_source_metrics.client_lead_source_id
        is distinct from report_lead_sources.client_lead_source_id
    order by report_lead_source_metrics.id
    limit 20
  ) as mismatches;
  if v_count > 0 then
    v_mismatches := v_mismatches || format(
      ' report_lead_source_metrics: %s rows (sample IDs: %s);', v_count, v_examples
    );
  end if;

  if v_mismatches <> '' then
    raise exception using
      errcode = '23514',
      message = 'report configuration ownership audit failed:' || v_mismatches;
  end if;
end;
$$;

-- Add the owner keys used by composite foreign keys. These values are copied
-- from the corresponding parent and are filled by triggers for future writes.
alter table public.report_platforms
  add column client_id uuid;
alter table public.report_metrics
  add column client_id uuid,
  add column client_platform_id uuid;
alter table public.report_lead_sources
  add column client_id uuid;
alter table public.report_lead_source_metrics
  add column client_id uuid,
  add column client_lead_source_id uuid;

update public.report_platforms as report_platforms
set client_id = reports.client_id
from public.reports as reports
where reports.id = report_platforms.report_id;

update public.report_metrics as report_metrics
set client_id = report_platforms.client_id,
    client_platform_id = report_platforms.client_platform_id
from public.report_platforms as report_platforms
where report_platforms.id = report_metrics.report_platform_id;

update public.report_lead_sources as report_lead_sources
set client_id = reports.client_id
from public.reports as reports
where reports.id = report_lead_sources.report_id;

update public.report_lead_source_metrics as report_lead_source_metrics
set client_id = report_lead_sources.client_id,
    client_lead_source_id = report_lead_sources.client_lead_source_id
from public.report_lead_sources as report_lead_sources
where report_lead_sources.id = report_lead_source_metrics.report_lead_source_id;

alter table public.report_platforms
  alter column client_id set not null;
alter table public.report_lead_sources
  alter column client_id set not null;
alter table public.report_metrics
  alter column client_id set not null;
alter table public.report_lead_source_metrics
  alter column client_id set not null;

-- PostgreSQL requires a unique key for each composite foreign-key target.
-- reports(id, client_id) already has reports_id_client_unique from migration 11.
alter table public.client_platforms
  add constraint client_platforms_id_client_id_unique unique (id, client_id);
alter table public.client_metrics
  add constraint client_metrics_id_client_platform_id_unique unique (id, client_platform_id);
alter table public.report_platforms
  add constraint report_platforms_id_client_id_unique unique (id, client_id),
  add constraint report_platforms_id_client_platform_id_unique unique (id, client_platform_id);
alter table public.client_lead_sources
  add constraint client_lead_sources_id_client_id_unique unique (id, client_id);
alter table public.client_lead_source_metrics
  add constraint client_lead_source_metrics_id_source_id_unique
    unique (id, client_lead_source_id);
alter table public.report_lead_sources
  add constraint report_lead_sources_id_client_id_unique unique (id, client_id),
  add constraint report_lead_sources_id_source_id_unique
    unique (id, client_lead_source_id);

-- Replace single-ID owner references with composite references. SET NULL only
-- on the configuration-ID column retains the report's copied snapshot fields.
alter table public.report_platforms
  drop constraint report_platforms_report_id_fkey,
  drop constraint report_platforms_client_platform_id_fkey,
  add constraint report_platforms_report_client_fkey
    foreign key (report_id, client_id)
    references public.reports (id, client_id)
    on delete cascade,
  add constraint report_platforms_client_platform_owner_fkey
    foreign key (client_platform_id, client_id)
    references public.client_platforms (id, client_id)
    on delete set null (client_platform_id);

alter table public.report_metrics
  drop constraint report_metrics_report_platform_id_fkey,
  drop constraint report_metrics_client_metric_id_fkey,
  add constraint report_metrics_parent_platform_fkey
    foreign key (report_platform_id, client_id)
    references public.report_platforms (id, client_id)
    on update cascade
    on delete cascade,
  add constraint report_metrics_client_metric_platform_fkey
    foreign key (client_metric_id, client_platform_id)
    references public.client_metrics (id, client_platform_id)
    on delete set null (client_metric_id),
  add constraint report_metrics_metric_requires_platform_check
    check (client_metric_id is null or client_platform_id is not null);

alter table public.report_lead_sources
  drop constraint report_lead_sources_report_id_fkey,
  drop constraint report_lead_sources_client_lead_source_id_fkey,
  add constraint report_lead_sources_report_client_fkey
    foreign key (report_id, client_id)
    references public.reports (id, client_id)
    on delete cascade,
  add constraint report_lead_sources_client_source_owner_fkey
    foreign key (client_lead_source_id, client_id)
    references public.client_lead_sources (id, client_id)
    on delete set null (client_lead_source_id);

alter table public.report_lead_source_metrics
  drop constraint report_lead_source_metrics_report_lead_source_id_fkey,
  drop constraint report_lead_source_metrics_client_lead_source_metric_id_fkey,
  add constraint report_lead_source_metrics_parent_source_fkey
    foreign key (report_lead_source_id, client_id)
    references public.report_lead_sources (id, client_id)
    on update cascade
    on delete cascade,
  add constraint report_lead_source_metrics_client_metric_source_fkey
    foreign key (client_lead_source_metric_id, client_lead_source_id)
    references public.client_lead_source_metrics (id, client_lead_source_id)
    on delete set null (client_lead_source_metric_id),
  add constraint report_lead_source_metrics_metric_requires_source_check
    check (client_lead_source_metric_id is null or client_lead_source_id is not null);

-- Derive owner columns from locked parent rows on writes. The composite FKs
-- protect the reverse path too: parent/configuration ownership can't be moved
-- to a different client while a report reference depends on the old key.
create function private.sync_report_configuration_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_table_name = 'report_platforms' then
    select reports.client_id
    into new.client_id
    from public.reports as reports
    where reports.id = new.report_id
    for key share;
    if not found then
      raise exception using errcode = '23503', message = 'report_not_found';
    end if;
  elsif tg_table_name = 'report_metrics' then
    select report_platforms.client_id, report_platforms.client_platform_id
    into new.client_id, new.client_platform_id
    from public.report_platforms as report_platforms
    where report_platforms.id = new.report_platform_id
    for key share;
    if not found then
      raise exception using errcode = '23503', message = 'report_platform_not_found';
    end if;
    if new.client_platform_id is null then
      new.client_metric_id := null;
    end if;
  elsif tg_table_name = 'report_lead_sources' then
    select reports.client_id
    into new.client_id
    from public.reports as reports
    where reports.id = new.report_id
    for key share;
    if not found then
      raise exception using errcode = '23503', message = 'report_not_found';
    end if;
  elsif tg_table_name = 'report_lead_source_metrics' then
    select report_lead_sources.client_id, report_lead_sources.client_lead_source_id
    into new.client_id, new.client_lead_source_id
    from public.report_lead_sources as report_lead_sources
    where report_lead_sources.id = new.report_lead_source_id
    for key share;
    if not found then
      raise exception using errcode = '23503', message = 'report_lead_source_not_found';
    end if;
    if new.client_lead_source_id is null then
      new.client_lead_source_metric_id := null;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.sync_report_configuration_owner()
  from public, anon, authenticated;

create trigger report_platforms_sync_client_owner
before insert or update of report_id, client_id on public.report_platforms
for each row execute function private.sync_report_configuration_owner();

create trigger report_metrics_sync_client_platform
before insert or update of report_platform_id, client_id, client_platform_id, client_metric_id
on public.report_metrics
for each row execute function private.sync_report_configuration_owner();

create trigger report_lead_sources_sync_client_owner
before insert or update of report_id, client_id on public.report_lead_sources
for each row execute function private.sync_report_configuration_owner();

create trigger report_lead_source_metrics_sync_client_source
before insert or update of report_lead_source_id, client_id, client_lead_source_id,
  client_lead_source_metric_id on public.report_lead_source_metrics
for each row execute function private.sync_report_configuration_owner();

-- Keep copied configuration references synchronized when the parent snapshot
-- is detached or moved. These triggers clear only the optional configuration
-- pointer and preserve all report snapshot values. Using a single FK from each
-- metric table to its parent also keeps legacy PostgREST embeds unambiguous.
create function private.sync_report_platform_metric_configuration()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.client_platform_id is distinct from old.client_platform_id then
    update public.report_metrics as report_metrics
    set client_platform_id = new.client_platform_id,
        client_metric_id = null
    where report_metrics.report_platform_id = new.id;
  end if;
  return new;
end;
$$;

revoke all on function private.sync_report_platform_metric_configuration()
  from public, anon, authenticated;

create trigger report_platforms_sync_metric_configuration
after update of client_platform_id on public.report_platforms
for each row
when (old.client_platform_id is distinct from new.client_platform_id)
execute function private.sync_report_platform_metric_configuration();

create function private.sync_report_lead_source_metric_configuration()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.client_lead_source_id is distinct from old.client_lead_source_id then
    update public.report_lead_source_metrics as report_lead_source_metrics
    set client_lead_source_id = new.client_lead_source_id,
        client_lead_source_metric_id = null
    where report_lead_source_metrics.report_lead_source_id = new.id;
  end if;
  return new;
end;
$$;

revoke all on function private.sync_report_lead_source_metric_configuration()
  from public, anon, authenticated;

create trigger report_lead_sources_sync_metric_configuration
after update of client_lead_source_id on public.report_lead_sources
for each row
when (old.client_lead_source_id is distinct from new.client_lead_source_id)
execute function private.sync_report_lead_source_metric_configuration();

-- Follow the existing active-app-user authorization helper. Separate policies
-- make each granted operation explicit; anon has no table privileges or policy.
alter table public.client_lead_source_metrics enable row level security;
alter table public.report_lead_source_metrics enable row level security;

revoke all on table public.client_lead_source_metrics from public, anon, authenticated;
revoke all on table public.report_lead_source_metrics from public, anon, authenticated;

grant select, insert, update, delete
  on table public.client_lead_source_metrics to authenticated;
grant select, insert, update, delete
  on table public.report_lead_source_metrics to authenticated;

drop policy if exists "Authenticated users can manage client lead source metrics"
  on public.client_lead_source_metrics;
drop policy if exists "Authenticated users can manage report lead source metrics"
  on public.report_lead_source_metrics;

create policy "Active app users can view client lead source metrics"
on public.client_lead_source_metrics for select to authenticated
using ((select private.is_active_app_user()));

create policy "Active app users can create client lead source metrics"
on public.client_lead_source_metrics for insert to authenticated
with check ((select private.is_active_app_user()));

create policy "Active app users can update client lead source metrics"
on public.client_lead_source_metrics for update to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));

create policy "Active app users can delete client lead source metrics"
on public.client_lead_source_metrics for delete to authenticated
using ((select private.is_active_app_user()));

create policy "Active app users can view report lead source metrics"
on public.report_lead_source_metrics for select to authenticated
using ((select private.is_active_app_user()));

create policy "Active app users can create report lead source metrics"
on public.report_lead_source_metrics for insert to authenticated
with check ((select private.is_active_app_user()));

create policy "Active app users can update report lead source metrics"
on public.report_lead_source_metrics for update to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));

create policy "Active app users can delete report lead source metrics"
on public.report_lead_source_metrics for delete to authenticated
using ((select private.is_active_app_user()));
