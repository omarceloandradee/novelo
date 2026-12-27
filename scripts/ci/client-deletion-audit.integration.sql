-- Run as postgres in the local disposable stack with migration 23 applied.
begin;

-- Reject a single synthetic audit entry to exercise rollback after DELETE.
alter table private.report_deletion_audit
  add constraint ci_client_audit_forced_failure
  check (client_name is distinct from 'CI audit forced failure') not valid;

do $$
declare
  admin_id uuid := gen_random_uuid();
  member_id uuid := gen_random_uuid();
  eligible_id uuid := gen_random_uuid();
  protected_id uuid := gen_random_uuid();
  rollback_id uuid := gen_random_uuid();
  logo_path text := eligible_id::text || '/logo.png';
  rollback_path text := rollback_id::text || '/logo.png';
  job_id uuid;
  result text;
  failed_constraint text;
  api_role text;
  privilege text;
begin
  insert into auth.users (id, email)
  values (admin_id, admin_id || '@example.test'), (member_id, member_id || '@example.test');
  insert into public.user_access (user_id, role, is_active)
  values (admin_id, 'admin', true), (member_id, 'member', true);

  -- Catalog fixtures satisfy the existing logo reference trigger. This test
  -- exercises the database queue, without uploading or deleting file bytes.
  insert into storage.objects (bucket_id, name)
  values ('client-logos', logo_path), ('client-logos', rollback_path);

  insert into public.clients (id, name, slug, is_active, logo_url)
  values
    (eligible_id, 'CI audit inactive client', eligible_id::text, false, logo_path),
    (protected_id, 'CI audit protected client', protected_id::text, true, null),
    (rollback_id, 'CI audit forced failure', rollback_id::text, true, rollback_path);
  insert into public.reports (client_id, period_start, client_name_snapshot)
  values (protected_id, date '2049-12-01', 'CI audit protected client');

  perform set_config('request.jwt.claim.sub', member_id::text, true);
  begin
    perform public.delete_client_if_eligible(eligible_id);
    raise exception 'Member deletion unexpectedly succeeded';
  exception when insufficient_privilege then
    null;
  end;
  if not exists (select 1 from public.clients where id = eligible_id)
    or exists (select 1 from private.report_deletion_audit where client_id = eligible_id) then
    raise exception 'Unauthorized deletion changed client or audit state';
  end if;

  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  select deletion_status into strict result from public.delete_client_if_eligible(protected_id);
  if result <> 'has_reports'
    or not exists (select 1 from public.clients where id = protected_id)
    or exists (select 1 from private.report_deletion_audit where client_id = protected_id) then
    raise exception 'Protected client was not blocked without audit';
  end if;

  begin
    perform public.delete_client_if_eligible(rollback_id);
    raise exception 'Expected forced audit failure';
  exception when check_violation then
    get stacked diagnostics failed_constraint = constraint_name;
    if failed_constraint <> 'ci_client_audit_forced_failure' then raise; end if;
  end;
  if not exists (select 1 from public.clients where id = rollback_id)
    or exists (select 1 from private.report_deletion_audit where client_id = rollback_id)
    or exists (select 1 from private.client_logo_cleanup_jobs where object_path = rollback_path) then
    raise exception 'Deletion, audit and cleanup job did not roll back together';
  end if;

  select deletion_status, cleanup_job_id into strict result, job_id
  from public.delete_client_if_eligible(eligible_id);
  if result <> 'deleted' or job_id is null
    or exists (select 1 from public.clients where id = eligible_id) then
    raise exception 'Eligible client was not deleted with a cleanup job';
  end if;

  if not public.finish_client_logo_cleanup_job(job_id, 'storage_unavailable') then
    raise exception 'Could not record Storage failure';
  end if;
  if not exists (select 1 from private.client_logo_cleanup_jobs
      where id = job_id and attempts = 1 and completed_at is null
        and last_error_code = 'storage_unavailable') then
    raise exception 'Storage failure did not leave a pending cleanup job';
  end if;
  if not public.finish_client_logo_cleanup_job(job_id) then
    raise exception 'Could not record Storage recovery';
  end if;
  if not exists (select 1 from private.client_logo_cleanup_jobs
      where id = job_id and attempts = 2 and completed_at is not null
        and last_error_code is null) then
    raise exception 'Storage recovery did not complete the existing cleanup job';
  end if;

  select deletion_status into strict result from public.delete_client_if_eligible(eligible_id);
  if result <> 'not_found'
    or (select count(*) from private.report_deletion_audit where client_id = eligible_id) <> 1
    or not exists (
      select 1 from private.report_deletion_audit
      where client_id = eligible_id and record_id = eligible_id
        and actor_user_id = admin_id and occurred_at = transaction_timestamp()
        and operation = 'delete' and record_type = 'client'
        and client_name = 'CI audit inactive client' and previous_status = 'inactive'
        and reference_period_start is null and reference_period_end is null
    ) then
    raise exception 'Expected exactly one complete audit event after deletion and retry';
  end if;

  if not (select relrowsecurity from pg_class where oid = 'private.report_deletion_audit'::regclass) then
    raise exception 'Audit RLS is disabled';
  end if;
  foreach api_role in array array['anon', 'authenticated', 'service_role'] loop
    foreach privilege in array array['SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE'] loop
      if has_table_privilege(api_role, 'private.report_deletion_audit', privilege) then
        raise exception 'Unexpected audit privilege: % %', api_role, privilege;
      end if;
    end loop;
  end loop;
end;
$$;

rollback;
select 'PASS: client audit, authorization, protected client, transaction rollback, cleanup retry and audit ACL';
