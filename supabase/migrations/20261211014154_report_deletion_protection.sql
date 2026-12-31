-- Destructive report operations are serialized in Postgres and allowed only
-- for active administrators. Existing records without durable publication
-- evidence are conservatively retained as legacy_unknown.

create table private.report_publication_history (
  record_type text not null
    check (record_type in ('monthly', 'consolidated')),
  record_id uuid not null,
  client_id uuid not null,
  reference_period_start date,
  reference_period_end date,
  history_state text not null
    check (history_state in ('ever_published', 'legacy_unknown')),
  last_published_snapshot jsonb,
  snapshot_captured_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (record_type, record_id),
  constraint report_publication_history_period_range_check
    check (
      reference_period_start is null
      or reference_period_end is null
      or reference_period_start <= reference_period_end
    ),
  constraint report_publication_history_unknown_snapshot_check
    check (
      history_state <> 'legacy_unknown'
      or last_published_snapshot is null
    )
);

alter table private.report_publication_history enable row level security;
revoke all on table private.report_publication_history
  from public, anon, authenticated, service_role;

comment on table private.report_publication_history is
  'Private publication evidence and the latest snapshot retained across unpublishing. Missing rows are reports created after this migration and never published.';

-- Every pre-existing row is represented. Only records still published are
-- positively classified as ever published. All other legacy records are
-- conservatively unknown: older grants allowed link rows to be deleted, so
-- absence of a link cannot prove that a draft or completed report was never
-- published. Link rows were also writable in older versions, so their presence
-- alone is not treated as proof.
insert into private.report_publication_history (
  record_type,
  record_id,
  client_id,
  reference_period_start,
  reference_period_end,
  history_state,
  last_published_snapshot,
  snapshot_captured_at
)
select
  'monthly',
  reports.id,
  reports.client_id,
  reports.period_start,
  reports.period_start,
  case
    when reports.status = 'published' then 'ever_published'
    else 'legacy_unknown'
  end,
  published_payload.payload,
  case when published_payload.payload is not null then now() end
from public.reports as reports
left join public.report_public_links as public_links
  on public_links.report_id = reports.id
left join lateral (
  select public.get_public_report_payload(public_links.token) as payload
  where reports.status = 'published'
    and public_links.is_active = true
    and (public_links.expires_at is null or public_links.expires_at > now())
) as published_payload on true;

insert into private.report_publication_history (
  record_type,
  record_id,
  client_id,
  reference_period_start,
  reference_period_end,
  history_state,
  last_published_snapshot,
  snapshot_captured_at
)
select
  'consolidated',
  consolidated_reports.id,
  consolidated_reports.client_id,
  periods.period_start,
  periods.period_end,
  case
    when consolidated_reports.status = 'published'
      then 'ever_published'
    else 'legacy_unknown'
  end,
  consolidated_reports.published_payload,
  case
    when consolidated_reports.published_payload is not null then now()
  end
from public.consolidated_reports as consolidated_reports
left join lateral (
  select min(reports.period_start) as period_start,
         max(reports.period_start) as period_end
  from public.consolidated_report_items as items
  join public.reports as reports on reports.id = items.report_id
  where items.consolidated_report_id = consolidated_reports.id
) as periods on true;

create table private.report_deletion_audit (
  id bigint generated always as identity primary key,
  actor_user_id uuid not null,
  occurred_at timestamptz not null default now(),
  operation text not null check (operation = 'delete'),
  record_type text not null check (record_type in ('monthly', 'consolidated')),
  record_id uuid not null,
  client_id uuid not null,
  reference_period_start date,
  reference_period_end date,
  previous_status text not null,
  constraint report_deletion_audit_period_range_check
    check (
      reference_period_start is null
      or reference_period_end is null
      or reference_period_start <= reference_period_end
    )
);

alter table private.report_deletion_audit enable row level security;
revoke all on table private.report_deletion_audit
  from public, anon, authenticated, service_role;

comment on table private.report_deletion_audit is
  'Append-only private audit records for successful report deletions; actor, record, client, reference period and previous status only.';

create function private.capture_monthly_report_publication_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_token text;
  v_snapshot jsonb;
begin
  if new.status <> 'published'
    or (tg_op = 'UPDATE' and old.status = 'published') then
    return new;
  end if;

  select public_links.token
  into v_token
  from public.report_public_links as public_links
  where public_links.report_id = new.id
    and public_links.is_active = true
    and public_links.revoked_at is null
    and (public_links.expires_at is null or public_links.expires_at > now());

  if v_token is null then
    raise exception using errcode = '23514', message = 'publication_link_required';
  end if;

  v_snapshot := public.get_public_report_payload(v_token);
  if v_snapshot is null then
    raise exception using errcode = '23514', message = 'publication_snapshot_unavailable';
  end if;

  insert into private.report_publication_history (
    record_type,
    record_id,
    client_id,
    reference_period_start,
    reference_period_end,
    history_state,
    last_published_snapshot,
    snapshot_captured_at
  )
  values (
    'monthly',
    new.id,
    new.client_id,
    new.period_start,
    new.period_start,
    'ever_published',
    v_snapshot,
    now()
  )
  on conflict (record_type, record_id) do update
  set client_id = excluded.client_id,
      reference_period_start = excluded.reference_period_start,
      reference_period_end = excluded.reference_period_end,
      history_state = 'ever_published',
      last_published_snapshot = excluded.last_published_snapshot,
      snapshot_captured_at = excluded.snapshot_captured_at,
      updated_at = now();

  return new;
end;
$$;

revoke all on function private.capture_monthly_report_publication_history()
  from public, anon, authenticated, service_role;

create trigger reports_capture_publication_history
after insert or update on public.reports
for each row execute function private.capture_monthly_report_publication_history();

create function private.capture_consolidated_publication_history()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_period_start date;
  v_period_end date;
begin
  if new.status <> 'published'
    or (tg_op = 'UPDATE' and old.status = 'published') then
    return new;
  end if;

  if new.published_payload is null then
    raise exception using errcode = '23514', message = 'publication_snapshot_required';
  end if;

  select min(reports.period_start), max(reports.period_start)
  into v_period_start, v_period_end
  from public.consolidated_report_items as items
  join public.reports as reports on reports.id = items.report_id
  where items.consolidated_report_id = new.id;

  insert into private.report_publication_history (
    record_type,
    record_id,
    client_id,
    reference_period_start,
    reference_period_end,
    history_state,
    last_published_snapshot,
    snapshot_captured_at
  )
  values (
    'consolidated',
    new.id,
    new.client_id,
    v_period_start,
    v_period_end,
    'ever_published',
    new.published_payload,
    now()
  )
  on conflict (record_type, record_id) do update
  set client_id = excluded.client_id,
      reference_period_start = excluded.reference_period_start,
      reference_period_end = excluded.reference_period_end,
      history_state = 'ever_published',
      last_published_snapshot = excluded.last_published_snapshot,
      snapshot_captured_at = excluded.snapshot_captured_at,
      updated_at = now();

  return new;
end;
$$;

revoke all on function private.capture_consolidated_publication_history()
  from public, anon, authenticated, service_role;

create trigger consolidated_reports_capture_publication_history
after insert or update on public.consolidated_reports
for each row execute function private.capture_consolidated_publication_history();

create function private.check_report_deletion_eligibility(
  p_record_type text,
  p_record_id uuid
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
  v_history_state text;
begin
  if (select auth.uid()) is null or not (select private.is_active_admin()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if p_record_type is null or p_record_type not in ('monthly', 'consolidated') then
    raise exception using errcode = '22023', message = 'report_type_invalid';
  end if;
  if p_record_id is null then
    raise exception using errcode = '22004', message = 'report_id_required';
  end if;

  if p_record_type = 'monthly' then
    select reports.status into v_status
    from public.reports as reports
    where reports.id = p_record_id;
    if not found then return 'not_found'; end if;
    if v_status = 'published' then return 'published'; end if;
    if v_status not in ('draft', 'complete') then return 'status_not_deletable'; end if;
    select history.history_state into v_history_state
    from private.report_publication_history as history
    where history.record_type = 'monthly' and history.record_id = p_record_id;
    if found then
      if v_history_state = 'legacy_unknown' then return 'legacy_unknown'; end if;
      return 'ever_published';
    end if;
    if exists (
      select 1 from public.consolidated_report_items as items
      where items.report_id = p_record_id
    ) then
      return 'linked_to_consolidated';
    end if;
    return 'eligible';
  end if;

  select reports.status into v_status
  from public.consolidated_reports as reports
  where reports.id = p_record_id;
  if not found then return 'not_found'; end if;
  if v_status = 'published' then return 'published'; end if;
  if v_status <> 'draft' then return 'status_not_deletable'; end if;
  select history.history_state into v_history_state
  from private.report_publication_history as history
  where history.record_type = 'consolidated' and history.record_id = p_record_id;
  if found then
    if v_history_state = 'legacy_unknown' then return 'legacy_unknown'; end if;
    return 'ever_published';
  end if;
  return 'eligible';
end;
$$;

revoke all on function private.check_report_deletion_eligibility(text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function private.check_report_deletion_eligibility(text, uuid)
  to authenticated;

create function public.check_report_deletion_eligibility(
  p_record_type text,
  p_record_id uuid
)
returns text
language sql
security invoker
set search_path = ''
as $$
  select private.check_report_deletion_eligibility(p_record_type, p_record_id);
$$;

revoke all on function public.check_report_deletion_eligibility(text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.check_report_deletion_eligibility(text, uuid)
  to authenticated;

create function private.delete_report_if_eligible(
  p_record_type text,
  p_record_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client_id uuid;
  v_period_start date;
  v_period_end date;
  v_status text;
  v_history_state text;
begin
  if (select auth.uid()) is null or not (select private.is_active_admin()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if p_record_type is null or p_record_type not in ('monthly', 'consolidated') then
    raise exception using errcode = '22023', message = 'report_type_invalid';
  end if;
  if p_record_id is null then
    raise exception using errcode = '22004', message = 'report_id_required';
  end if;

  if p_record_type = 'monthly' then
    select reports.client_id, reports.period_start, reports.status
    into v_client_id, v_period_start, v_status
    from public.reports as reports
    where reports.id = p_record_id
    for update;
    if not found then
      raise exception using errcode = 'P0002', message = 'report_not_found';
    end if;
    if v_status = 'published' then
      raise exception using errcode = 'P0001', message = 'report_published_protected';
    end if;
    if v_status not in ('draft', 'complete') then
      raise exception using errcode = 'P0001', message = 'report_status_not_deletable';
    end if;

    select history.history_state into v_history_state
    from private.report_publication_history as history
    where history.record_type = 'monthly' and history.record_id = p_record_id
    for update;
    if found and v_history_state = 'legacy_unknown' then
      raise exception using errcode = 'P0001', message = 'report_publication_history_unknown';
    end if;
    if found then
      raise exception using errcode = 'P0001', message = 'report_previously_published';
    end if;
    if exists (
      select 1 from public.consolidated_report_items as items
      where items.report_id = p_record_id
    ) then
      raise exception using errcode = 'P0001', message = 'report_linked_to_consolidated';
    end if;

    insert into private.report_deletion_audit (
      actor_user_id, operation, record_type, record_id, client_id,
      reference_period_start, reference_period_end, previous_status
    ) values (
      (select auth.uid()), 'delete', 'monthly', p_record_id, v_client_id,
      v_period_start, v_period_start, v_status
    );

    delete from public.reports as reports where reports.id = p_record_id;
    return p_record_id;
  end if;

  select reports.client_id, reports.status
  into v_client_id, v_status
  from public.consolidated_reports as reports
  where reports.id = p_record_id
  for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'consolidated_report_not_found';
  end if;
  if v_status = 'published' then
    raise exception using errcode = 'P0001', message = 'consolidated_report_published_protected';
  end if;
  if v_status <> 'draft' then
    raise exception using errcode = 'P0001', message = 'consolidated_report_status_not_deletable';
  end if;

  select history.history_state into v_history_state
  from private.report_publication_history as history
  where history.record_type = 'consolidated' and history.record_id = p_record_id
  for update;
  if found and v_history_state = 'legacy_unknown' then
    raise exception using errcode = 'P0001', message = 'consolidated_publication_history_unknown';
  end if;
  if found then
    raise exception using errcode = 'P0001', message = 'consolidated_report_previously_published';
  end if;

  select min(reports.period_start), max(reports.period_start)
  into v_period_start, v_period_end
  from public.consolidated_report_items as items
  join public.reports as reports on reports.id = items.report_id
  where items.consolidated_report_id = p_record_id;

  insert into private.report_deletion_audit (
    actor_user_id, operation, record_type, record_id, client_id,
    reference_period_start, reference_period_end, previous_status
  ) values (
    (select auth.uid()), 'delete', 'consolidated', p_record_id, v_client_id,
    v_period_start, v_period_end, v_status
  );

  delete from public.consolidated_reports as reports where reports.id = p_record_id;
  return p_record_id;
end;
$$;

revoke all on function private.delete_report_if_eligible(text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function private.delete_report_if_eligible(text, uuid)
  to authenticated;

create function public.delete_report_if_eligible(
  p_record_type text,
  p_record_id uuid
)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.delete_report_if_eligible(p_record_type, p_record_id);
$$;

revoke all on function public.delete_report_if_eligible(text, uuid)
  from public, anon, authenticated, service_role;
grant execute on function public.delete_report_if_eligible(text, uuid)
  to authenticated;

-- Direct Data API deletes are denied. Existing select/insert/update access and
-- the active-user RLS semantics are unchanged.
revoke delete on table public.reports, public.consolidated_reports
  from public, anon, authenticated, service_role;

drop policy if exists "Active app users can manage reports" on public.reports;
create policy "Active app users can read reports"
  on public.reports for select to authenticated
  using ((select private.is_active_app_user()));
create policy "Active app users can insert reports"
  on public.reports for insert to authenticated
  with check ((select private.is_active_app_user()));
create policy "Active app users can update reports"
  on public.reports for update to authenticated
  using ((select private.is_active_app_user()))
  with check ((select private.is_active_app_user()));

drop policy if exists "Active app users can delete consolidated drafts"
  on public.consolidated_reports;
