-- Run with ON_ERROR_STOP as the local postgres role. All fixtures roll back.
begin;

create function pg_temp.verify(passed boolean, label text) returns void
language plpgsql as $$
begin
  if passed is distinct from true then raise exception 'FAILED: %', label; end if;
end;
$$;
grant execute on function pg_temp.verify(boolean, text) to anon, authenticated;

insert into auth.users (id, email) values
  ('40000000-0000-4000-8000-000000000001', 'staff@example.invalid'),
  ('40000000-0000-4000-8000-000000000002', 'inactive@example.invalid'),
  ('40000000-0000-4000-8000-000000000003', 'unassigned@example.invalid');
insert into public.user_access (user_id, role, is_active) values
  ('40000000-0000-4000-8000-000000000001', 'admin', true),
  ('40000000-0000-4000-8000-000000000002', 'member', false);

select pg_temp.verify(not has_table_privilege('anon', 'public.reports', 'SELECT'), 'anon cannot read reports');
select pg_temp.verify(not has_table_privilege('authenticated', 'public.consolidated_reports', 'UPDATE'), 'snapshot is not directly writable');
select pg_temp.verify(not has_table_privilege('authenticated', 'public.consolidated_report_items', 'INSERT'), 'composition is not directly writable');
select pg_temp.verify(not has_table_privilege('authenticated', 'public.report_public_links', 'UPDATE'), 'monthly link requires RPC');
select pg_temp.verify(not has_table_privilege('authenticated', 'public.consolidated_report_public_links', 'UPDATE'), 'consolidated link requires RPC');
select pg_temp.verify(not has_function_privilege('anon', 'public.publish_report(uuid,text)', 'EXECUTE'), 'anon cannot publish');
select pg_temp.verify(not has_function_privilege('authenticated', 'private.get_public_report_payload(text)', 'EXECUTE'), 'unguarded payload function is restricted');

-- The full-stack test uses the Storage API. Keep these rows for the
-- portable PostgreSQL test, where there is no object service.
insert into storage.objects (bucket_id, name)
select bucket_id, name from (values
  ('client-logos', '50000000-0000-4000-8000-000000000001/logo-current.png'),
  ('client-logos', '50000000-0000-4000-8000-000000000001/logo-replacement.png'),
  ('client-logos', '50000000-0000-4000-8000-000000000001/logo-unused.png')
) as fixture(bucket_id, name)
where current_setting('phase04.storage_metadata_fixture', true) is distinct from 'off';

create function pg_temp.reject_platform_fixture() returns trigger language plpgsql as $$
begin
  if new.client_id = '50000000-0000-4000-8000-000000000003' then
    raise exception using errcode = '23514', message = 'synthetic platform failure';
  end if;
  return new;
end;
$$;
create trigger phase04_test_platform_failure before insert on public.client_platforms
for each row execute function pg_temp.reject_platform_fixture();

create function pg_temp.reject_lead_metric_fixture() returns trigger language plpgsql as $$
begin
  if exists (select 1 from public.client_lead_sources where id = new.client_lead_source_id and slug = 'rollback-source') then
    raise exception using errcode = '23514', message = 'synthetic metric failure';
  end if;
  return new;
end;
$$;
create trigger phase04_test_metric_failure before insert on public.client_lead_source_metrics
for each row execute function pg_temp.reject_lead_metric_fixture();

set local role authenticated;
select set_config('request.jwt.claim.sub', '40000000-0000-4000-8000-000000000001', true);
do $$
declare
  v_client_id constant uuid := '50000000-0000-4000-8000-000000000001';
  storage_fixture constant boolean := current_setting('phase04.storage_metadata_fixture', true) is distinct from 'off';
  current_logo constant text := case when storage_fixture then v_client_id || '/logo-current.png' end;
  platform_id uuid := (select id from public.platforms where is_active order by id limit 1);
  lead_id uuid;
begin
  perform public.save_client_details(v_client_id, true, 'Cliente sintético', 'cliente-sintetico', null, null, true,
    array[platform_id, platform_id], current_logo, false);
  perform pg_temp.verify((select count(*) = 1 from public.client_platforms where client_platforms.client_id = v_client_id), 'save deduplicates platforms');
  begin
    perform public.save_client_details('50000000-0000-4000-8000-000000000003', true, 'Rollback', 'rollback', null, null, true,
      array[platform_id], null, false);
    raise exception 'client save should have rolled back';
  exception when check_violation then null;
  end;
  perform pg_temp.verify(not exists (select 1 from public.clients where slug = 'rollback'), 'platform failure rolls back client row');
  begin
    perform public.save_client_details(v_client_id, false, 'Rollback', 'rollback', null, null, true,
      array['50000000-0000-4000-8000-000000000002'::uuid], null, true);
    raise exception 'invalid platform set should have failed';
  exception when invalid_parameter_value then null;
  end;
  perform pg_temp.verify(exists (
    select 1 from public.clients where id = v_client_id and name = 'Cliente sintético'
      and logo_url is not distinct from current_logo
  ), 'failed edit leaves identity intact');
  lead_id := public.create_client_lead_source(v_client_id, 'Origem sintética', 'origem-sintetica');
  perform pg_temp.verify(exists (select 1 from public.client_lead_source_metrics where client_lead_source_id = lead_id and slug = 'leads'), 'new source includes default metric');
  begin
    perform public.create_client_lead_source(v_client_id, 'Rollback', 'rollback-source');
    raise exception 'lead source should have rolled back';
  exception when check_violation then null;
  end;
  perform pg_temp.verify(not exists (select 1 from public.client_lead_sources where slug = 'rollback-source'), 'metric failure rolls back source');

  perform set_config('phase04.prior_month', public.create_monthly_report(v_client_id, '2025-09-01')::text, true);
  perform set_config('phase04.first_month', public.create_monthly_report(v_client_id, '2025-10-01')::text, true);
  perform set_config('phase04.second_month', public.create_monthly_report(v_client_id, '2025-11-01')::text, true);
  if not storage_fixture then return; end if;
  perform pg_temp.verify(public.save_client_details(v_client_id, false, 'Cliente sintético', 'cliente-sintetico', null, null, true,
    array[platform_id], v_client_id || '/logo-replacement.png', false) = v_client_id || '/logo-current.png', 'previous path returned by committed write');
  begin
    delete from storage.objects where bucket_id = 'client-logos' and name = v_client_id || '/logo-current.png';
    raise exception 'snapshot logo should not have been removed';
  exception when foreign_key_violation then null;
  end;
  begin
    delete from storage.objects where bucket_id = 'client-logos' and name = v_client_id || '/logo-replacement.png';
    raise exception 'current logo should not have been removed';
  exception when foreign_key_violation then null;
  end;
  delete from storage.objects where bucket_id = 'client-logos' and name = v_client_id || '/logo-unused.png';
  delete from storage.objects where bucket_id = 'client-logos' and name = v_client_id || '/logo-unused.png';
  perform pg_temp.verify(not exists (select 1 from storage.objects where name = v_client_id || '/logo-unused.png'), 'unreferenced logo cleanup can be retried');
end;
$$;

reset role;
update public.reports set status = 'complete' where id in (
  current_setting('phase04.prior_month')::uuid, current_setting('phase04.first_month')::uuid,
  current_setting('phase04.second_month')::uuid
);
update public.report_lead_source_metrics as metrics set value = 7
from public.report_lead_sources as sources
where metrics.report_lead_source_id = sources.id and sources.report_id = current_setting('phase04.prior_month')::uuid;

set local role authenticated;
do $$
declare
  first_month constant uuid := current_setting('phase04.first_month')::uuid;
  second_month constant uuid := current_setting('phase04.second_month')::uuid;
  v_client_id constant uuid := '50000000-0000-4000-8000-000000000001';
  cid uuid;
  monthly_token text;
  draft_to_delete uuid;
begin
  begin
    update public.reports set status = 'published' where id = first_month;
    raise exception 'direct monthly publication should have been denied';
  exception when insufficient_privilege then null;
  end;
  monthly_token := public.publish_report(first_month, repeat('x', 43)) ->> 'token';
  perform pg_temp.verify(monthly_token ~ '^[A-Za-z0-9_-]{43}$' and monthly_token <> repeat('x', 43), 'issuer generates monthly token');
  perform set_config('phase04.monthly_token', monthly_token, true);
  perform public.publish_report(second_month, repeat('x', 43));
  cid := public.create_consolidated_report_draft(v_client_id, 'Dois meses', array[first_month, second_month]);
  perform public.update_consolidated_report_draft(cid, 'Dois meses atualizados', array[first_month, second_month]);
  draft_to_delete := public.create_consolidated_report_draft(v_client_id, 'Rascunho descartável', array[first_month, second_month]);
  begin
    delete from public.consolidated_reports where id = draft_to_delete;
    raise exception 'direct consolidated draft deletion should have been denied';
  exception when insufficient_privilege then null;
  end;
  perform public.delete_report_if_eligible('consolidated', draft_to_delete);
  perform pg_temp.verify(not exists (select 1 from public.consolidated_reports where id = draft_to_delete), 'eligible consolidated draft deletion succeeds through RPC');
  perform pg_temp.verify(not exists (select 1 from public.consolidated_report_items where consolidated_report_id = draft_to_delete), 'eligible draft deletion cascades');
  perform set_config('phase04.cid', cid::text, true);
end;
$$;

set local role anon;
do $$
declare
  payload jsonb := public.get_public_report_payload(current_setting('phase04.monthly_token'));
begin
  perform pg_temp.verify(payload is not null, 'anon reads valid monthly payload');
  perform pg_temp.verify(payload #>> '{report,previousReportExists}' = 'false', 'unpublished comparison is off by default');
  perform pg_temp.verify(payload #> '{leadSources,0,metrics,0,previousValue}' = 'null', 'default excludes prior unpublished value');
  perform pg_temp.verify(not (payload ?| array['id','token','clientId','published_payload']), 'anonymous payload has no administrative envelope');
end;
$$;

set local role authenticated;
update public.reports set allow_unpublished_previous_comparison = true
where id = current_setting('phase04.first_month')::uuid;
select set_config('phase04.consolidated_token', public.publish_consolidated_report(current_setting('phase04.cid')::uuid, repeat('x', 43)) ->> 'token', true);
do $$
declare
  published_id constant uuid := current_setting('phase04.cid')::uuid;
begin
  begin
    delete from public.consolidated_reports where id = published_id;
    raise exception 'direct published consolidated deletion should have been denied';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.delete_report_if_eligible('consolidated', published_id);
    raise exception 'published consolidated deletion through RPC should have been denied';
  exception when raise_exception then
    if sqlerrm <> 'consolidated_report_published_protected' then raise; end if;
  end;
  perform pg_temp.verify(exists (
    select 1 from public.consolidated_reports
    where id = published_id and status = 'published'
  ), 'published consolidated remains protected');
end;
$$;

set local role anon;
do $$
declare
  monthly jsonb := public.get_public_report_payload(current_setting('phase04.monthly_token'));
  consolidated jsonb := public.get_public_consolidated_report_payload(current_setting('phase04.consolidated_token'));
begin
  perform pg_temp.verify(monthly #>> '{report,previousReportExists}' = 'true', 'opt-in enables previous completed month');
  perform pg_temp.verify(monthly #>> '{leadSources,0,metrics,0,previousValue}' = '7', 'opt-in exposes only matched comparison value');
  perform pg_temp.verify(consolidated ->> 'version' = '2', 'consolidated publishes the current payload version');
  perform pg_temp.verify(jsonb_path_exists(consolidated, '$.reports[*].leadSources[*].metrics[*].previousValue ? (@ == 7)'), 'consolidated freezes opted-in comparison');
  perform pg_temp.verify(not (consolidated ?| array['id','token','clientId','published_payload']), 'consolidated has no administrative envelope');
  perform set_config('phase04.snapshot', consolidated::text, true);
end;
$$;

set local role authenticated;
update public.reports set allow_unpublished_previous_comparison = false
where id = current_setting('phase04.first_month')::uuid;
select set_config('phase04.rotated_consolidated_token', public.regenerate_consolidated_report_public_link(current_setting('phase04.cid')::uuid, repeat('x', 43)) ->> 'token', true);

set local role anon;
select pg_temp.verify(public.get_public_consolidated_report_payload(current_setting('phase04.consolidated_token')) is null, 'rotation invalidates old consolidated token');
select pg_temp.verify(public.get_public_consolidated_report_payload(current_setting('phase04.rotated_consolidated_token')) = current_setting('phase04.snapshot')::jsonb, 'rotation and source edits preserve snapshot');

set local role authenticated;
select public.unpublish_consolidated_report(current_setting('phase04.cid')::uuid) ->> 'status';
select set_config('phase04.republished_consolidated_token', public.publish_consolidated_report(current_setting('phase04.cid')::uuid, repeat('x', 43)) ->> 'token', true);
select public.unpublish_report(current_setting('phase04.first_month')::uuid) ->> 'status';
select set_config('phase04.republished_monthly_token', public.publish_report(current_setting('phase04.first_month')::uuid, repeat('x', 43)) ->> 'token', true);

set local role anon;
select pg_temp.verify(public.get_public_report_payload(current_setting('phase04.monthly_token')) is null, 'monthly republish never reactivates old token');
select pg_temp.verify(public.get_public_report_payload(current_setting('phase04.republished_monthly_token')) is not null, 'monthly republish serves new token');
select pg_temp.verify(public.get_public_consolidated_report_payload(current_setting('phase04.rotated_consolidated_token')) is null, 'revoked consolidated token stays unavailable');
select pg_temp.verify(public.get_public_consolidated_report_payload(current_setting('phase04.republished_consolidated_token')) is not null, 'consolidated republish serves new token');

reset role;
update public.report_public_links set expires_at = now() - interval '1 second' where report_id = current_setting('phase04.first_month')::uuid;
update public.consolidated_report_public_links set expires_at = now() - interval '1 second' where consolidated_report_id = current_setting('phase04.cid')::uuid;
set local role anon;
select pg_temp.verify(public.get_public_report_payload(current_setting('phase04.republished_monthly_token')) is null, 'monthly expiry enforced');
select pg_temp.verify(public.get_public_consolidated_report_payload(current_setting('phase04.republished_consolidated_token')) is null, 'consolidated expiry enforced');

set local role authenticated;
select set_config('phase04.expired_monthly_rotation', public.regenerate_report_public_link(current_setting('phase04.first_month')::uuid, repeat('x', 43)) ->> 'token', true);
select set_config('phase04.expired_consolidated_rotation', public.regenerate_consolidated_report_public_link(current_setting('phase04.cid')::uuid, repeat('x', 43)) ->> 'token', true);
set local role anon;
select pg_temp.verify(public.get_public_report_payload(current_setting('phase04.expired_monthly_rotation')) is null, 'monthly rotation preserves expiry');
select pg_temp.verify(public.get_public_consolidated_report_payload(current_setting('phase04.expired_consolidated_rotation')) is null, 'consolidated rotation preserves expiry');

set local role authenticated;
do $$
declare
  uid text;
begin
  foreach uid in array array['40000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000003'] loop
    perform set_config('request.jwt.claim.sub', uid, true);
    perform pg_temp.verify(not exists (select 1 from public.clients), 'inactive and unassigned roles are filtered by RLS');
    begin
      perform public.unpublish_report(current_setting('phase04.first_month')::uuid);
      raise exception 'inactive or unassigned account was allowed to unpublish';
    exception when insufficient_privilege then null;
    end;
    begin
      perform public.unpublish_consolidated_report(current_setting('phase04.cid')::uuid);
      raise exception 'inactive or unassigned account was allowed to unpublish the consolidated report';
    exception when insufficient_privilege then null;
    end;
  end loop;
end;
$$;

reset role;
do $$
begin
  if exists (select 1 from public.clients where slug = 'cliente-legado-sintetico') then
    perform pg_temp.verify((select is_active and revoked_at is null and expires_at > now() from public.report_public_links where token = repeat('A', 43)), 'legacy valid link and expiry preserved');
    perform pg_temp.verify((select count(*) = 2 from public.report_public_links where token in (repeat('B', 43), repeat('C', 43)) and not is_active and revoked_at is not null), 'legacy inconsistent links repaired');
    execute 'set local role anon';
    perform pg_temp.verify(public.get_public_report_payload(repeat('A', 43)) is not null, 'legacy monthly link remains readable');
    perform pg_temp.verify(public.get_public_report_payload(repeat('B', 43)) is null, 'legacy revoked link is unavailable');
    perform pg_temp.verify(public.get_public_report_payload(repeat('C', 43)) is null, 'legacy unpublished link is unavailable');
    perform pg_temp.verify(public.get_public_consolidated_report_payload(repeat('D', 43)) @> '{"version":1,"title":"Legado V1","includedPeriods":["2025-01-01","2025-02-01"]}'::jsonb, 'legacy V1 snapshot stays readable');
    perform pg_temp.verify(public.get_public_consolidated_report_payload(repeat('E', 43)) @> '{"version":2,"title":"Legado V2","includedPeriods":["2025-01-01","2025-02-01"]}'::jsonb, 'legacy V2 snapshot stays readable');
  end if;
end;
$$;

rollback;
