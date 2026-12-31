-- The write-capable implementations live outside the Data API schema.
-- Keep existing public signatures so older application deployments can still call them.
create function private.generate_report_token()
returns text
language sql
volatile
set search_path = ''
as $$
  select rtrim(translate(encode(extensions.gen_random_bytes(32), 'base64'), '+/', '-_'), '=');
$$;
revoke all on function private.generate_report_token() from public, anon, authenticated;

create or replace function private.publish_report(
  p_report_id uuid,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_status text;
  public_link public.report_public_links%rowtype;
begin
  if (select auth.uid()) is null or not (select private.is_active_app_user()) then
    raise exception using errcode = '42501', message = 'authentication_required';
  end if;

  if p_report_id is null or p_token is null
    or p_token !~ '^[A-Za-z0-9_-]{43,128}$' then
    raise exception using errcode = '22023', message = 'invalid_publish_request';
  end if;

  p_token := private.generate_report_token();

  select reports.status
  into current_status
  from public.reports as reports
  where reports.id = p_report_id
  for update;

  if current_status is null then
    raise exception using errcode = 'P0002', message = 'report_not_found';
  end if;

  if current_status <> 'complete' then
    raise exception using errcode = '22023', message = 'report_must_be_complete';
  end if;

  insert into public.report_public_links (
    report_id,
    token,
    is_active,
    expires_at,
    revoked_at
  )
  values (p_report_id, p_token, true, null, null)
  on conflict (report_id) do update
  set
    token = excluded.token,
    is_active = true,
    revoked_at = null
  returning * into public_link;

  update public.reports
  set status = 'published'
  where reports.id = p_report_id;

  return jsonb_build_object(
    'token', public_link.token,
    'isActive', public_link.is_active
  );
end;
$$;

revoke all on function private.publish_report(uuid, text) from public, anon, authenticated;
grant execute on function private.publish_report(uuid, text) to authenticated;

create or replace function public.publish_report(p_report_id uuid, p_token text)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.publish_report(p_report_id, p_token);
$$;
revoke all on function public.publish_report(uuid, text) from public, anon, authenticated;
grant execute on function public.publish_report(uuid, text) to authenticated;

create or replace function private.unpublish_report(p_report_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_status text;
begin
  if (select auth.uid()) is null or not (select private.is_active_app_user()) then
    raise exception using errcode = '42501', message = 'authentication_required';
  end if;

  select reports.status
  into current_status
  from public.reports as reports
  where reports.id = p_report_id
  for update;

  if current_status is null then
    raise exception using errcode = 'P0002', message = 'report_not_found';
  end if;

  if current_status <> 'published' then
    raise exception using errcode = '22023', message = 'report_not_published';
  end if;

  update public.report_public_links
  set
    is_active = false,
    revoked_at = coalesce(revoked_at, now())
  where report_public_links.report_id = p_report_id;

  if not found then
    raise exception using errcode = 'P0002', message = 'public_link_not_found';
  end if;

  update public.reports
  set status = 'complete'
  where reports.id = p_report_id;

  return jsonb_build_object('status', 'complete');
end;
$$;

revoke all on function private.unpublish_report(uuid) from public, anon, authenticated;
grant execute on function private.unpublish_report(uuid) to authenticated;

create or replace function public.unpublish_report(p_report_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.unpublish_report(p_report_id);
$$;
revoke all on function public.unpublish_report(uuid) from public, anon, authenticated;
grant execute on function public.unpublish_report(uuid) to authenticated;

create or replace function private.regenerate_report_public_link(
  p_report_id uuid,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_status text;
  public_link public.report_public_links%rowtype;
begin
  if (select auth.uid()) is null or not (select private.is_active_app_user()) then
    raise exception using errcode = '42501', message = 'authentication_required';
  end if;

  if p_report_id is null or p_token is null
    or p_token !~ '^[A-Za-z0-9_-]{43,128}$' then
    raise exception using errcode = '22023', message = 'invalid_regeneration_request';
  end if;

  p_token := private.generate_report_token();

  select reports.status
  into current_status
  from public.reports as reports
  where reports.id = p_report_id
  for update;

  if current_status is null then
    raise exception using errcode = 'P0002', message = 'report_not_found';
  end if;

  if current_status <> 'published' then
    raise exception using errcode = '22023', message = 'report_not_published';
  end if;

  update public.report_public_links
  set
    token = p_token,
    is_active = true,
    revoked_at = null
  where report_public_links.report_id = p_report_id
  returning * into public_link;

  if public_link.id is null then
    raise exception using errcode = 'P0002', message = 'public_link_not_found';
  end if;

  return jsonb_build_object(
    'token', public_link.token,
    'isActive', public_link.is_active
  );
end;
$$;

revoke all on function private.regenerate_report_public_link(uuid, text) from public, anon, authenticated;
grant execute on function private.regenerate_report_public_link(uuid, text) to authenticated;

create or replace function public.regenerate_report_public_link(p_report_id uuid, p_token text)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.regenerate_report_public_link(p_report_id, p_token);
$$;
revoke all on function public.regenerate_report_public_link(uuid, text) from public, anon, authenticated;
grant execute on function public.regenerate_report_public_link(uuid, text) to authenticated;

create or replace function private.publish_consolidated_report(
  p_consolidated_report_id uuid,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_consolidated_report public.consolidated_reports%rowtype;
  v_client public.clients%rowtype;
  v_item_count integer;
  v_current_report_count integer;
  v_published_current_report_count integer;
  v_current_report_ids uuid[];
  v_payload jsonb;
  v_public_link public.consolidated_report_public_links%rowtype;
  v_published_at timestamptz := now();
begin
  if (select auth.uid()) is null
    or not (select private.is_active_app_user()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  if p_consolidated_report_id is null or p_token is null
    or p_token !~ '^[A-Za-z0-9_-]{43,128}$' then
    raise exception using errcode = '22023', message = 'invalid_publish_request';
  end if;

  p_token := private.generate_report_token();

  select consolidated_reports.*
  into v_consolidated_report
  from public.consolidated_reports as consolidated_reports
  where consolidated_reports.id = p_consolidated_report_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'consolidated_report_not_found';
  end if;

  if v_consolidated_report.status <> 'draft' then
    raise exception using errcode = '22023', message = 'consolidated_report_must_be_draft';
  end if;

  select public_links.*
  into v_public_link
  from public.consolidated_report_public_links as public_links
  where public_links.consolidated_report_id = v_consolidated_report.id
  for update;

  if found and v_public_link.token = p_token then
    raise exception using errcode = '22023', message = 'new_public_token_required';
  end if;

  select clients.*
  into v_client
  from public.clients as clients
  where clients.id = v_consolidated_report.client_id
    and clients.is_active = true
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'client_not_found_or_inactive';
  end if;

  select count(*)::integer,
    array_agg(items.report_id order by items.report_id)
  into v_item_count, v_current_report_ids
  from public.consolidated_report_items as items
  where items.consolidated_report_id = v_consolidated_report.id;

  if v_item_count < 2 then
    raise exception using errcode = '22023', message = 'at_least_two_reports_are_required';
  end if;

  -- 20260812013000_consolidated_parent_lock_hardening makes the parent rows
  -- below the mandatory mutexes for all child DML. Lock the selected reports
  -- and every prior-period candidate once, in UUID order, before reading the
  -- child rows used to build the immutable snapshot.
  perform 1
  from public.reports as reports
  join (
    select distinct candidate_reports.id
    from public.reports as candidate_reports
    where candidate_reports.id = any(v_current_report_ids)
      or (
        candidate_reports.client_id = v_consolidated_report.client_id
        and candidate_reports.period_start in (
          select (current_reports.period_start - interval '1 month')::date
          from public.reports as current_reports
          where current_reports.id = any(v_current_report_ids)
        )
      )
  ) as report_ids_to_lock
    on report_ids_to_lock.id = reports.id
  order by reports.id asc
  for update of reports;

  select
    count(*)::integer,
    count(*) filter (
      where reports.client_id = v_consolidated_report.client_id
        and reports.status = 'published'
    )::integer
  into v_current_report_count, v_published_current_report_count
  from public.reports as reports
  join public.consolidated_report_items as items
    on items.report_id = reports.id
  where items.consolidated_report_id = v_consolidated_report.id;

  if v_current_report_count <> v_item_count
    or v_published_current_report_count <> v_item_count then
    raise exception using errcode = '22023', message = 'consolidated_items_must_belong_to_the_client_and_be_published';
  end if;

  -- Do not lock child rows directly. The hardening migration above guarantees
  -- any INSERT, UPDATE, or DELETE of an item/platform/metric/lead source first
  -- acquires its consolidated-report or report parent lock, so these reads are
  -- stable for the remainder of this transaction. The builder re-evaluates
  -- previous-report status and the locked current-report toggle; draft prior
  -- reports therefore never participate in the frozen comparison.

  update public.consolidated_reports
  set
    client_name_snapshot = v_client.name,
    client_logo_url_snapshot = v_client.logo_url,
    client_primary_color_snapshot = v_client.primary_color,
    client_website_snapshot = v_client.website
  where id = v_consolidated_report.id;

  v_payload := private.build_consolidated_published_payload(
    v_consolidated_report.id
  );

  update public.consolidated_reports
  set
    status = 'published',
    published_payload = v_payload,
    published_at = v_published_at
  where id = v_consolidated_report.id;

  insert into public.consolidated_report_public_links (
    consolidated_report_id,
    token,
    is_active,
    expires_at,
    revoked_at
  )
  values (v_consolidated_report.id, p_token, true, null, null)
  on conflict (consolidated_report_id) do update
  set
    token = excluded.token,
    is_active = true,
    revoked_at = null
  returning * into v_public_link;

  return jsonb_build_object(
    'token', v_public_link.token,
    'publishedAt', v_published_at
  );
end;
$$;

revoke all on function private.publish_consolidated_report(uuid, text) from public, anon, authenticated;
grant execute on function private.publish_consolidated_report(uuid, text) to authenticated;

create or replace function public.publish_consolidated_report(p_consolidated_report_id uuid, p_token text)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.publish_consolidated_report(p_consolidated_report_id, p_token);
$$;
revoke all on function public.publish_consolidated_report(uuid, text) from public, anon, authenticated;
grant execute on function public.publish_consolidated_report(uuid, text) to authenticated;

create or replace function private.unpublish_consolidated_report(
  p_consolidated_report_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_consolidated_report public.consolidated_reports%rowtype;
  v_public_link public.consolidated_report_public_links%rowtype;
begin
  if (select auth.uid()) is null
    or not (select private.is_active_app_user()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  if p_consolidated_report_id is null then
    raise exception using errcode = '22004', message = 'consolidated_report_id_required';
  end if;

  select consolidated_reports.*
  into v_consolidated_report
  from public.consolidated_reports as consolidated_reports
  where consolidated_reports.id = p_consolidated_report_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'consolidated_report_not_found';
  end if;

  if v_consolidated_report.status <> 'published' then
    raise exception using errcode = '22023', message = 'consolidated_report_not_published';
  end if;

  select public_links.*
  into v_public_link
  from public.consolidated_report_public_links as public_links
  where public_links.consolidated_report_id = v_consolidated_report.id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'consolidated_public_link_not_found';
  end if;

  update public.consolidated_report_public_links
  set
    is_active = false,
    revoked_at = now()
  where id = v_public_link.id;

  update public.consolidated_reports
  set
    status = 'draft',
    published_payload = null,
    published_at = null
  where id = v_consolidated_report.id;

  return jsonb_build_object('status', 'draft');
end;
$$;

revoke all on function private.unpublish_consolidated_report(uuid) from public, anon, authenticated;
grant execute on function private.unpublish_consolidated_report(uuid) to authenticated;

create or replace function public.unpublish_consolidated_report(p_consolidated_report_id uuid)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.unpublish_consolidated_report(p_consolidated_report_id);
$$;
revoke all on function public.unpublish_consolidated_report(uuid) from public, anon, authenticated;
grant execute on function public.unpublish_consolidated_report(uuid) to authenticated;

create or replace function private.regenerate_consolidated_report_public_link(
  p_consolidated_report_id uuid,
  p_token text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_consolidated_report public.consolidated_reports%rowtype;
  v_public_link public.consolidated_report_public_links%rowtype;
begin
  if (select auth.uid()) is null
    or not (select private.is_active_app_user()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;

  if p_consolidated_report_id is null or p_token is null
    or p_token !~ '^[A-Za-z0-9_-]{43,128}$' then
    raise exception using errcode = '22023', message = 'invalid_regeneration_request';
  end if;

  p_token := private.generate_report_token();

  select consolidated_reports.*
  into v_consolidated_report
  from public.consolidated_reports as consolidated_reports
  where consolidated_reports.id = p_consolidated_report_id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'consolidated_report_not_found';
  end if;

  if v_consolidated_report.status <> 'published'
    or v_consolidated_report.published_payload is null then
    raise exception using errcode = '22023', message = 'consolidated_report_not_published';
  end if;

  select public_links.*
  into v_public_link
  from public.consolidated_report_public_links as public_links
  where public_links.consolidated_report_id = v_consolidated_report.id
  for update;

  if not found then
    raise exception using errcode = 'P0002', message = 'consolidated_public_link_not_found';
  end if;

  if v_public_link.token = p_token then
    raise exception using errcode = '22023', message = 'new_public_token_required';
  end if;

  update public.consolidated_report_public_links
  set
    token = p_token,
    is_active = true,
    revoked_at = null
  where id = v_public_link.id
  returning * into v_public_link;

  return jsonb_build_object(
    'token', v_public_link.token,
    'isActive', v_public_link.is_active
  );
end;
$$;

revoke all on function private.regenerate_consolidated_report_public_link(uuid, text) from public, anon, authenticated;
grant execute on function private.regenerate_consolidated_report_public_link(uuid, text) to authenticated;

create or replace function public.regenerate_consolidated_report_public_link(p_consolidated_report_id uuid, p_token text)
returns jsonb
language sql
security invoker
set search_path = ''
as $$
  select private.regenerate_consolidated_report_public_link(p_consolidated_report_id, p_token);
$$;
revoke all on function public.regenerate_consolidated_report_public_link(uuid, text) from public, anon, authenticated;
grant execute on function public.regenerate_consolidated_report_public_link(uuid, text) to authenticated;

alter function public.create_consolidated_report_draft(uuid, text, uuid[]) set schema private;
alter function private.create_consolidated_report_draft(uuid, text, uuid[]) security definer;
revoke all on function private.create_consolidated_report_draft(uuid, text, uuid[]) from public, anon, authenticated;
grant execute on function private.create_consolidated_report_draft(uuid, text, uuid[]) to authenticated;

create or replace function public.create_consolidated_report_draft(p_client_id uuid, p_title text, p_report_ids uuid[])
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.create_consolidated_report_draft(p_client_id, p_title, p_report_ids);
$$;
revoke all on function public.create_consolidated_report_draft(uuid, text, uuid[]) from public, anon, authenticated;
grant execute on function public.create_consolidated_report_draft(uuid, text, uuid[]) to authenticated;

alter function public.update_consolidated_report_draft(uuid, text, uuid[]) set schema private;
alter function private.update_consolidated_report_draft(uuid, text, uuid[]) security definer;
revoke all on function private.update_consolidated_report_draft(uuid, text, uuid[]) from public, anon, authenticated;
grant execute on function private.update_consolidated_report_draft(uuid, text, uuid[]) to authenticated;

create or replace function public.update_consolidated_report_draft(p_consolidated_report_id uuid, p_title text, p_report_ids uuid[])
returns uuid
language sql
security invoker
set search_path = ''
as $$
  select private.update_consolidated_report_draft(p_consolidated_report_id, p_title, p_report_ids);
$$;
revoke all on function public.update_consolidated_report_draft(uuid, text, uuid[]) from public, anon, authenticated;
grant execute on function public.update_consolidated_report_draft(uuid, text, uuid[]) to authenticated;

revoke execute on function private.build_consolidated_published_payload(uuid)
  from public, anon, authenticated;

-- A draft may still be deleted through the existing authenticated API.
revoke insert, update on public.consolidated_reports from authenticated;
drop policy "Active app users can manage consolidated reports" on public.consolidated_reports;
create policy "Active app users can read consolidated reports"
  on public.consolidated_reports for select to authenticated
  using ((select private.is_active_app_user()));
create policy "Active app users can delete consolidated drafts"
  on public.consolidated_reports for delete to authenticated
  using (status = 'draft' and (select private.is_active_app_user()));

revoke insert, update, delete on public.consolidated_report_items from authenticated;
revoke insert, update, delete on public.report_public_links, public.consolidated_report_public_links from authenticated;
-- Referential cascades still run the item lock trigger during a permitted draft deletion.
alter function private.enforce_consolidated_item_parent_lock() security definer;

-- Monthly draft/complete transitions stay available to existing clients.
-- Only publishing RPCs may transition an API row into or out of published.
create function private.guard_monthly_publication_status()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if new.status = 'published' then
        raise exception using errcode = '42501', message = 'publication_requires_rpc';
      end if;
    elsif new.status is distinct from old.status
      and (new.status = 'published' or old.status = 'published') then
      raise exception using errcode = '42501', message = 'publication_requires_rpc';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.guard_monthly_publication_status() from public, anon, authenticated;
create trigger reports_guard_publication_status
before insert or update of status on public.reports
for each row execute function private.guard_monthly_publication_status();

-- Only repair inconsistent rows. Existing usable tokens and expiration dates stay intact.
update public.report_public_links as links
set is_active = false, revoked_at = coalesce(links.revoked_at, now())
from public.reports as reports
where reports.id = links.report_id and links.is_active
  and (links.revoked_at is not null or reports.status <> 'published');

update public.consolidated_report_public_links as links
set is_active = false, revoked_at = coalesce(links.revoked_at, now())
from public.consolidated_reports as reports
where reports.id = links.consolidated_report_id and links.is_active
  and (links.revoked_at is not null or reports.status <> 'published');

alter table public.report_public_links
  add constraint report_public_links_active_not_revoked
  check (is_active = (revoked_at is null));
alter table public.consolidated_report_public_links
  add constraint consolidated_links_active_not_revoked
  check (is_active = (revoked_at is null));

-- Keep the current V2 individual payload builder and its comparison rules.
-- The entry point adds the missing revoked_at check under the same SQL snapshot.
alter function public.get_public_report_payload(text) set schema private;
revoke all on function private.get_public_report_payload(text) from public, anon, authenticated;

create function public.get_public_report_payload(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when exists (
    select 1
    from public.report_public_links as links
    join public.reports as reports on reports.id = links.report_id
    where links.token = p_token
      and links.is_active and links.revoked_at is null
      and (links.expires_at is null or links.expires_at > now())
      and reports.status = 'published'
  ) then private.get_public_report_payload(p_token) end;
$$;
revoke all on function public.get_public_report_payload(text) from public, anon, authenticated;
grant execute on function public.get_public_report_payload(text) to anon;
