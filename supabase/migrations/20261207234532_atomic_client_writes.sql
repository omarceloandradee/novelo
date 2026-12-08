-- Keep the identity and the platform selection in the same transaction.
create function public.save_client_details(
  p_client_id uuid, p_create boolean, p_name text, p_slug_base text,
  p_website text, p_primary_color text, p_is_active boolean,
  p_platform_ids uuid[], p_new_logo_path text, p_remove_logo boolean
)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_previous_logo text;
  v_logo text;
  v_slug text;
  v_platform_ids uuid[];
begin
  if not (select private.is_active_app_user()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if p_client_id is null or p_create is null or p_remove_logo is null
    or p_slug_base is null or p_slug_base !~ '^[a-z0-9]+(-[a-z0-9]+)*$'
    or char_length(p_slug_base) > 100
    or p_platform_ids is null or cardinality(p_platform_ids) > 100
    or array_position(p_platform_ids, null) is not null
    or (p_new_logo_path is not null and split_part(p_new_logo_path, '/', 1) <> p_client_id::text) then
    raise exception using errcode = '22023', message = 'invalid_client_details';
  end if;

  -- Slugs are global. Allocate suffixes under one transaction lock, then take
  -- the client row lock before computing the logo and synchronizing platforms.
  perform pg_advisory_xact_lock(892163284, 1);
  if not p_create then
    select clients.logo_url into v_previous_logo
    from public.clients where id = p_client_id for update;
    if not found then
      raise exception using errcode = 'P0002', message = 'client_not_found';
    end if;
  end if;

  select array(select distinct id from unnest(p_platform_ids) as ids(id))
  into v_platform_ids;
  if exists (
    select 1 from unnest(v_platform_ids) as selected(id)
    where not exists (select 1 from public.platforms where id = selected.id and is_active)
  ) then
    raise exception using errcode = '22023', message = 'client_platform_unavailable';
  end if;

  for suffix in 1..1000 loop
    v_slug := case when suffix = 1 then p_slug_base else p_slug_base || '-' || suffix end;
    exit when not exists (select 1 from public.clients where slug = v_slug and id <> p_client_id);
    v_slug := null;
  end loop;
  if v_slug is null then
    raise exception using errcode = '23505', message = 'client_slug_unavailable';
  end if;

  v_logo := coalesce(p_new_logo_path, case when not p_remove_logo then v_previous_logo end);
  if p_create then
    insert into public.clients (id, name, slug, website, primary_color, is_active, logo_url)
    values (p_client_id, p_name, v_slug, p_website, p_primary_color, p_is_active, v_logo);
  else
    update public.clients set name = p_name, slug = v_slug, website = p_website,
      primary_color = p_primary_color, is_active = p_is_active, logo_url = v_logo
    where id = p_client_id;
  end if;

  delete from public.client_platforms
  where client_id = p_client_id and not (platform_id = any(v_platform_ids));

  insert into public.client_platforms (client_id, platform_id, is_active)
  select p_client_id, id, true from unnest(v_platform_ids) as ids(id)
  on conflict (client_id, platform_id) do update set is_active = true
  where not client_platforms.is_active;

  return case when v_previous_logo is distinct from v_logo then v_previous_logo end;
end;
$$;
revoke all on function public.save_client_details(uuid, boolean, text, text, text, text, boolean, uuid[], text, boolean)
  from public, anon, authenticated;
grant execute on function public.save_client_details(uuid, boolean, text, text, text, text, boolean, uuid[], text, boolean)
  to authenticated;

create function public.create_client_lead_source(p_client_id uuid, p_name text, p_slug_base text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_slug text;
begin
  if not (select private.is_active_app_user()) then
    raise exception using errcode = '42501', message = 'not_authorized';
  end if;
  if p_slug_base is null or char_length(p_slug_base) > 100
    or p_slug_base !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception using errcode = '22023', message = 'invalid_lead_source';
  end if;

  perform 1 from public.clients where id = p_client_id for update;
  if not found then
    raise exception using errcode = 'P0002', message = 'client_not_found';
  end if;
  for suffix in 1..1000 loop
    v_slug := case when suffix = 1 then p_slug_base else p_slug_base || '-' || suffix end;
    exit when not exists (select 1 from public.client_lead_sources where client_id = p_client_id and slug = v_slug);
    v_slug := null;
  end loop;
  if v_slug is null then
    raise exception using errcode = '23505', message = 'lead_source_slug_unavailable';
  end if;

  insert into public.client_lead_sources (client_id, name, slug, sort_order)
  select p_client_id, p_name, v_slug, coalesce(max(sort_order), 0) + 10
  from public.client_lead_sources where client_id = p_client_id
  returning id into v_id;

  insert into public.client_lead_source_metrics
    (client_lead_source_id, name, slug, value_type, performance_direction, comparison_mode, decimal_places, sort_order)
  values (v_id, 'Leads', 'leads', 'integer', 'higher_is_better', 'percentage', 0, 10);
  return v_id;
end;
$$;
revoke all on function public.create_client_lead_source(uuid, text, text) from public, anon, authenticated;
grant execute on function public.create_client_lead_source(uuid, text, text) to authenticated;

-- Serialize removal and reference creation on the object path. This is separate
-- from the row locks used to serialize client edits and report publication.
create function private.guard_client_logo_reference()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_path text;
begin
  if tg_table_name = 'clients' then
    v_path := new.logo_url;
    if tg_op = 'UPDATE' and v_path is not distinct from old.logo_url then return new; end if;
  else
    v_path := new.client_logo_url_snapshot;
    if tg_op = 'UPDATE' and v_path is not distinct from old.client_logo_url_snapshot then return new; end if;
  end if;
  if v_path is null then return new; end if;

  perform pg_advisory_xact_lock(hashtextextended(v_path, 492863));
  if not exists (select 1 from storage.objects where bucket_id = 'client-logos' and name = v_path) then
    -- Allow an existing legacy reference to continue appearing in its own reports.
    if tg_table_name <> 'clients' and exists (
      select 1 from public.clients where id = new.client_id and logo_url = v_path
    ) then return new; end if;
    raise exception using errcode = '23503', message = 'client_logo_object_not_found';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_client_logo_reference() from public, anon, authenticated;
create trigger clients_guard_logo_reference
before insert or update of logo_url on public.clients
for each row execute function private.guard_client_logo_reference();
create trigger reports_guard_logo_reference
before insert or update of client_logo_url_snapshot on public.reports
for each row execute function private.guard_client_logo_reference();
create trigger consolidated_reports_guard_logo_reference
before insert or update of client_logo_url_snapshot on public.consolidated_reports
for each row execute function private.guard_client_logo_reference();

create function private.guard_client_logo_removal()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.bucket_id = 'client-logos' then
    if tg_op = 'UPDATE' and new.bucket_id = old.bucket_id and new.name = old.name then
      return new;
    end if;
    perform pg_advisory_xact_lock(hashtextextended(old.name, 492863));
    if exists (select 1 from public.clients where logo_url = old.name)
      or exists (select 1 from public.reports where client_logo_url_snapshot = old.name)
      or exists (
        select 1 from public.consolidated_reports
        where client_logo_url_snapshot = old.name
          or published_payload #>> '{client,logoPath}' = old.name
          or jsonb_path_exists(
            published_payload,
            '$.reports[*].client.logoPath ? (@ == $path)',
            jsonb_build_object('path', old.name)
          )
      ) then
      raise exception using errcode = '23503', message = 'client_logo_is_referenced';
    end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;
revoke all on function private.guard_client_logo_removal() from public, anon, authenticated;
create trigger client_logos_guard_removal
before delete or update of bucket_id, name on storage.objects
for each row execute function private.guard_client_logo_removal();

-- Uploads use immutable paths and never need the overwrite/move permission.
drop policy "Active app users can update client logos" on storage.objects;
