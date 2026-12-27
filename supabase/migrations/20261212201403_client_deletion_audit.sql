-- Preserve the existing table, its audit history and its access controls.
alter table private.report_deletion_audit
  drop constraint report_deletion_audit_record_type_check,
  add column client_name text,
  add constraint report_deletion_audit_record_type_check
    check (record_type in ('monthly', 'consolidated', 'client')),
  add constraint report_deletion_audit_client_record_check
    check (
      record_type <> 'client'
      or (
        record_id = client_id
        and client_name is not null
        and previous_status in ('active', 'inactive')
        and reference_period_start is null
        and reference_period_end is null
      )
    );

comment on table private.report_deletion_audit is
  'Private append-only audit of successful report and client deletions. Client deletions include the name and status at deletion time.';

create or replace function public.delete_client_if_eligible(p_client_id uuid)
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
  v_client_name text;
  v_client_is_active boolean;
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

  -- Recheck eligibility after locking the client against concurrent FK writes.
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
  where clients.id = p_client_id
  returning clients.name, clients.is_active into strict v_client_name, v_client_is_active;

  insert into private.report_deletion_audit (
    actor_user_id, operation, record_type, record_id, client_id, client_name, previous_status
  ) values (
    (select auth.uid()), 'delete', 'client', p_client_id, p_client_id, v_client_name,
    case when v_client_is_active then 'active' else 'inactive' end
  );

  return query select 'deleted'::text, v_cleanup_job_id, v_logo_path;
end;
$$;
