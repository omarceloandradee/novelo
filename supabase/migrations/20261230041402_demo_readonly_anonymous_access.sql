-- Read-only access for anonymous sessions is deliberately inert by default.
-- The opt-in row is enabled only in the isolated novelo-demo database after
-- this migration is applied. Copying this migration to another environment
-- therefore does not grant anonymous access there.
create table private.demo_access_settings (
  singleton boolean primary key default true check (singleton),
  is_enabled boolean not null default false
);

alter table private.demo_access_settings enable row level security;
revoke all on table private.demo_access_settings from public, anon, authenticated;

insert into private.demo_access_settings (singleton, is_enabled)
values (true, false)
on conflict (singleton) do nothing;

create or replace function private.is_demo_readonly_session()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (
      select settings.is_enabled
      from private.demo_access_settings as settings
      where settings.singleton = true
    ),
    false
  )
  and coalesce((select auth.jwt() ->> 'is_anonymous') = 'true', false);
$$;

revoke all on function private.is_demo_readonly_session() from public, anon;
grant execute on function private.is_demo_readonly_session() to authenticated;

create policy "Demo anonymous users can read clients"
on public.clients for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read platforms"
on public.platforms for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read client platforms"
on public.client_platforms for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read client lead sources"
on public.client_lead_sources for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read client lead source metrics"
on public.client_lead_source_metrics for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read client metrics"
on public.client_metrics for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read metric templates"
on public.metric_templates for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read reports"
on public.reports for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read report platforms"
on public.report_platforms for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read report metrics"
on public.report_metrics for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read report lead sources"
on public.report_lead_sources for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read report lead source metrics"
on public.report_lead_source_metrics for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read consolidated reports"
on public.consolidated_reports for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read consolidated report items"
on public.consolidated_report_items for select to authenticated
using ((select private.is_demo_readonly_session()));

create policy "Demo anonymous users can read client logos"
on storage.objects for select to authenticated
using (
  bucket_id = 'client-logos'
  and (select private.is_demo_readonly_session())
);
