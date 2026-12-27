-- Allow only active Novelo administrators to request permanent client removal.
-- Report rows and their snapshots remain protected; only client-owned setup rows
-- retain their existing cascades.

create or replace function private.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_access as access
    where access.user_id = (select auth.uid())
      and access.is_active = true
      and access.role = 'admin'
  );
$$;

revoke all on function private.is_active_admin() from public, anon, authenticated;

-- A parent client lock in the deletion RPC serializes with the FK's KEY SHARE
-- lock taken when a monthly or consolidated report is inserted.
alter table public.reports
  drop constraint reports_client_id_fkey;
alter table public.reports
  add constraint reports_client_id_fkey
  foreign key (client_id) references public.clients(id) on delete restrict;

alter table public.consolidated_reports
  drop constraint consolidated_reports_client_id_fkey;
alter table public.consolidated_reports
  add constraint consolidated_reports_client_id_fkey
  foreign key (client_id) references public.clients(id) on delete restrict;

create index reports_client_deletion_guard_idx on public.reports (client_id);

-- Storage cleanup happens after the client-row transaction commits. The private
-- outbox survives a failed Storage request and is retried by an admin.
create table private.client_logo_cleanup_jobs (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  object_path text not null check (btrim(object_path) <> ''),
  requested_by uuid not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  attempts integer not null default 0 check (attempts >= 0),
  last_error_code text check (
    last_error_code is null
    or last_error_code in ('storage_unavailable', 'logo_still_referenced')
  )
);

alter table private.client_logo_cleanup_jobs enable row level security;
revoke all on table private.client_logo_cleanup_jobs from public, anon, authenticated;

comment on table private.client_logo_cleanup_jobs is
  'Private retry queue for client logo objects after an authorized client deletion.';

create function public.check_client_deletion_eligibility(p_client_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select private.is_active_admin()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if p_client_id is null then
    raise exception using errcode = '22004', message = 'client_id_required';
  end if;
  if not exists (select 1 from public.clients where id = p_client_id) then
    return 'not_found';
  end if;
  if exists (select 1 from public.reports where client_id = p_client_id)
    or exists (
      select 1 from public.consolidated_reports where client_id = p_client_id
    ) then
    return 'has_reports';
  end if;
  return 'eligible';
end;
$$;

revoke all on function public.check_client_deletion_eligibility(uuid)
  from public, anon, authenticated;
grant execute on function public.check_client_deletion_eligibility(uuid)
  to authenticated;

create function public.delete_client_if_eligible(p_client_id uuid)
returns table (
  deletion_status text,
  cleanup_job_id uuid,
  object_path text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_logo_path text;
  v_cleanup_job_id uuid;
begin
  if (select auth.uid()) is null or not (select private.is_active_admin()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if p_client_id is null then
    raise exception using errcode = '22004', message = 'client_id_required';
  end if;

  select clients.logo_url
    into v_logo_path
  from public.clients as clients
  where clients.id = p_client_id
  for update;

  if not found then
    return query select 'not_found'::text, null::uuid, null::text;
    return;
  end if;

  -- This is the authoritative eligibility check. It runs after the row lock so
  -- a report committed by a concurrent transaction is observed here.
  if exists (select 1 from public.reports where client_id = p_client_id)
    or exists (
      select 1 from public.consolidated_reports where client_id = p_client_id
    ) then
    return query select 'has_reports'::text, null::uuid, null::text;
    return;
  end if;

  if v_logo_path is not null and btrim(v_logo_path) <> '' then
    if split_part(v_logo_path, '/', 1) <> p_client_id::text
      or v_logo_path !~ '^[0-9a-fA-F-]{36}/[^/].*$'
      or v_logo_path ~ '(^|/)\.\.?(/|$)' then
      raise exception using errcode = '22023', message = 'client_logo_path_invalid';
    end if;

    insert into private.client_logo_cleanup_jobs (object_path, requested_by)
    values (v_logo_path, (select auth.uid()))
    returning id into v_cleanup_job_id;
  end if;

  delete from public.clients as clients
  where clients.id = p_client_id;

  return query select 'deleted'::text, v_cleanup_job_id, v_logo_path;
end;
$$;

revoke all on function public.delete_client_if_eligible(uuid)
  from public, anon, authenticated;
grant execute on function public.delete_client_if_eligible(uuid)
  to authenticated;

create function public.get_pending_client_logo_cleanup_jobs()
returns table (job_id uuid, object_path text, attempts integer)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select private.is_active_admin()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  return query
  select jobs.id, jobs.object_path, jobs.attempts
  from private.client_logo_cleanup_jobs as jobs
  where jobs.completed_at is null
  order by jobs.created_at, jobs.id
  limit 100;
end;
$$;

revoke all on function public.get_pending_client_logo_cleanup_jobs()
  from public, anon, authenticated;
grant execute on function public.get_pending_client_logo_cleanup_jobs()
  to authenticated;

create function public.finish_client_logo_cleanup_job(
  p_job_id uuid,
  p_failure_code text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or not (select private.is_active_admin()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if p_job_id is null then
    raise exception using errcode = '22004', message = 'cleanup_job_id_required';
  end if;
  if p_failure_code is not null
    and p_failure_code not in ('storage_unavailable', 'logo_still_referenced') then
    raise exception using errcode = '22023', message = 'cleanup_failure_code_invalid';
  end if;

  update private.client_logo_cleanup_jobs as jobs
  set attempts = jobs.attempts + 1,
      completed_at = case when p_failure_code is null then now() else null end,
      last_error_code = p_failure_code
  where jobs.id = p_job_id and jobs.completed_at is null;

  return found;
end;
$$;

revoke all on function public.finish_client_logo_cleanup_job(uuid, text)
  from public, anon, authenticated;
grant execute on function public.finish_client_logo_cleanup_job(uuid, text)
  to authenticated;
