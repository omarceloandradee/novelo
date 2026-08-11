-- Security Gate P0: explicit application authorization and administrative RLS.
-- This migration intentionally does not auto-authorize users created after it runs.

create table public.user_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'member',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_access_role_check check (role in ('admin', 'member'))
);

create trigger user_access_set_updated_at
before update on public.user_access
for each row execute function public.set_updated_at();

-- Existing internal users retain access. Future auth.users rows receive no access
-- unless a trusted database administrator creates the corresponding row.
insert into public.user_access (user_id, role, is_active)
select users.id, 'admin', true
from auth.users as users
on conflict (user_id) do nothing;

-- This helper is deliberately private: it is used by RLS policies and must not
-- become a Data API/RPC surface in the public schema.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

alter table public.user_access enable row level security;

revoke all on table public.user_access from public, anon;
grant select on table public.user_access to authenticated;

create policy "Users can view only their own access record"
on public.user_access
for select
to authenticated
using ((select auth.uid()) = user_id);

create or replace function private.is_active_app_user()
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
  );
$$;

revoke all on function private.is_active_app_user() from public, anon;
grant execute on function private.is_active_app_user() to authenticated;

-- Administrative tables: an authenticated Supabase identity must also have an
-- active Novelo access record. Client rows intentionally have no DELETE policy.
drop policy if exists "Authenticated users can manage clients" on public.clients;
drop policy if exists "Authenticated users can manage platforms" on public.platforms;
drop policy if exists "Authenticated users can manage client platforms" on public.client_platforms;
drop policy if exists "Authenticated users can manage client lead sources" on public.client_lead_sources;
drop policy if exists "Authenticated users can manage metric templates" on public.metric_templates;
drop policy if exists "Authenticated users can manage client metrics" on public.client_metrics;
drop policy if exists "Authenticated users can manage reports" on public.reports;
drop policy if exists "Authenticated users can manage report platforms" on public.report_platforms;
drop policy if exists "Authenticated users can manage report metrics" on public.report_metrics;
drop policy if exists "Authenticated users can manage report lead sources" on public.report_lead_sources;
drop policy if exists "Authenticated users can manage report public links" on public.report_public_links;

revoke delete on table public.clients from authenticated;

-- The platform and metric-template catalogs are seeded/maintained outside the
-- application. Staff may read them, but the Data API must not mutate them.
revoke insert, update, delete on table public.platforms from authenticated;
grant select on table public.platforms to authenticated;
revoke insert, update, delete on table public.metric_templates from authenticated;
grant select on table public.metric_templates to authenticated;

create policy "Active app users can view clients"
on public.clients for select to authenticated
using ((select private.is_active_app_user()));
create policy "Active app users can create clients"
on public.clients for insert to authenticated
with check ((select private.is_active_app_user()));
create policy "Active app users can update clients"
on public.clients for update to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));

create policy "Active app users can view platforms"
on public.platforms for select to authenticated
using ((select private.is_active_app_user()));
create policy "Active app users can manage client platforms"
on public.client_platforms for all to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));
create policy "Active app users can manage client lead sources"
on public.client_lead_sources for all to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));
create policy "Active app users can view metric templates"
on public.metric_templates for select to authenticated
using ((select private.is_active_app_user()));
create policy "Active app users can manage client metrics"
on public.client_metrics for all to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));
create policy "Active app users can manage reports"
on public.reports for all to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));
create policy "Active app users can manage report platforms"
on public.report_platforms for all to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));
create policy "Active app users can manage report metrics"
on public.report_metrics for all to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));
create policy "Active app users can manage report lead sources"
on public.report_lead_sources for all to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));
create policy "Active app users can manage report public links"
on public.report_public_links for all to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));

-- Profiles remain strictly self-owned and now also require active Novelo access.
drop policy if exists "Users can view their own profile" on public.user_profiles;
drop policy if exists "Users can create their own profile" on public.user_profiles;
drop policy if exists "Users can update their own profile" on public.user_profiles;

create policy "Active users can view their own profile"
on public.user_profiles for select to authenticated
using (
  (select auth.uid()) = user_id
  and (select private.is_active_app_user())
);
create policy "Active users can create their own profile"
on public.user_profiles for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and (select private.is_active_app_user())
);
create policy "Active users can update their own profile"
on public.user_profiles for update to authenticated
using (
  (select auth.uid()) = user_id
  and (select private.is_active_app_user())
)
with check (
  (select auth.uid()) = user_id
  and (select private.is_active_app_user())
);

-- Keep client logo assets public for delivered reports, while limiting write and
-- listing operations to authorized staff. SVG is deliberately not accepted.
update storage.buckets
set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
where id = 'client-logos';

drop policy if exists "Authenticated users can view client logos" on storage.objects;
drop policy if exists "Authenticated users can upload client logos" on storage.objects;
drop policy if exists "Authenticated users can update client logos" on storage.objects;
drop policy if exists "Authenticated users can delete client logos" on storage.objects;

create policy "Active app users can view client logos"
on storage.objects for select to authenticated
using (
  bucket_id = 'client-logos'
  and (select private.is_active_app_user())
);
create policy "Active app users can upload client logos"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'client-logos'
  and (select private.is_active_app_user())
);
create policy "Active app users can update client logos"
on storage.objects for update to authenticated
using (
  bucket_id = 'client-logos'
  and (select private.is_active_app_user())
)
with check (
  bucket_id = 'client-logos'
  and (select private.is_active_app_user())
);
create policy "Active app users can delete client logos"
on storage.objects for delete to authenticated
using (
  bucket_id = 'client-logos'
  and (select private.is_active_app_user())
);

-- Private avatars are restricted both by active access and the user's own prefix.
drop policy if exists "Users can view their own avatars" on storage.objects;
drop policy if exists "Users can upload their own avatars" on storage.objects;
drop policy if exists "Users can update their own avatars" on storage.objects;
drop policy if exists "Users can delete their own avatars" on storage.objects;

create policy "Active users can view their own avatars"
on storage.objects for select to authenticated
using (
  bucket_id = 'user-avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and (select private.is_active_app_user())
);
create policy "Active users can upload their own avatars"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'user-avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and (select private.is_active_app_user())
);
create policy "Active users can update their own avatars"
on storage.objects for update to authenticated
using (
  bucket_id = 'user-avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and (select private.is_active_app_user())
)
with check (
  bucket_id = 'user-avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and (select private.is_active_app_user())
);
create policy "Active users can delete their own avatars"
on storage.objects for delete to authenticated
using (
  bucket_id = 'user-avatars'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
  and (select private.is_active_app_user())
);

-- Public report payload remains the intentional anonymous exception. It accepts
-- only a high-entropy token and never exposes administrative rows or IDs.
create or replace function public.get_public_report_payload(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  current_report record;
  previous_report_id uuid;
  previous_period_start date;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43,128}$' then
    return null;
  end if;

  select
    reports.id,
    reports.client_id,
    reports.period_start,
    reports.status,
    reports.client_name_snapshot,
    reports.client_logo_url_snapshot,
    reports.client_primary_color_snapshot,
    reports.client_website_snapshot
  into current_report
  from public.report_public_links as public_links
  join public.reports as reports
    on reports.id = public_links.report_id
  where public_links.token = p_token
    and public_links.is_active = true
    and public_links.revoked_at is null
    and (public_links.expires_at is null or public_links.expires_at > now())
    and reports.status = 'published';

  if not found then
    return null;
  end if;

  previous_period_start := (current_report.period_start - interval '1 month')::date;

  select reports.id
  into previous_report_id
  from public.reports as reports
  where reports.client_id = current_report.client_id
    and reports.period_start = previous_period_start;

  return jsonb_build_object(
    'report', jsonb_build_object(
      'status', current_report.status,
      'periodStart', current_report.period_start,
      'previousPeriodStart', previous_period_start,
      'previousReportExists', previous_report_id is not null
    ),
    'client', jsonb_build_object(
      'name', current_report.client_name_snapshot,
      'logoPath', current_report.client_logo_url_snapshot,
      'primaryColor', current_report.client_primary_color_snapshot,
      'website', current_report.client_website_snapshot
    ),
    'platforms', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'key', report_platforms.platform_slug,
          'name', report_platforms.platform_name,
          'slug', report_platforms.platform_slug,
          'category', report_platforms.category,
          'sortOrder', report_platforms.sort_order,
          'metrics', coalesce((
            select jsonb_agg(
              jsonb_build_object(
                'key', report_metrics.slug,
                'name', report_metrics.name,
                'slug', report_metrics.slug,
                'valueType', report_metrics.value_type,
                'performanceDirection', report_metrics.performance_direction,
                'comparisonMode', report_metrics.comparison_mode,
                'decimalPlaces', report_metrics.decimal_places,
                'sortOrder', report_metrics.sort_order,
                'currentValue', report_metrics.value,
                'previousValue', (
                  select previous_metrics.value
                  from public.report_platforms as previous_platforms
                  join public.report_metrics as previous_metrics
                    on previous_metrics.report_platform_id = previous_platforms.id
                  where previous_platforms.report_id = previous_report_id
                    and (
                      (
                        report_metrics.client_metric_id is not null
                        and previous_metrics.client_metric_id = report_metrics.client_metric_id
                      )
                      or (
                        previous_platforms.platform_slug = report_platforms.platform_slug
                        and previous_metrics.slug = report_metrics.slug
                      )
                    )
                  order by
                    case
                      when report_metrics.client_metric_id is not null
                        and previous_metrics.client_metric_id = report_metrics.client_metric_id
                      then 0
                      else 1
                    end
                  limit 1
                )
              )
              order by report_metrics.sort_order, report_metrics.name
            )
            from public.report_metrics
            where report_metrics.report_platform_id = report_platforms.id
          ), '[]'::jsonb)
        )
        order by report_platforms.sort_order, report_platforms.platform_name
      )
      from public.report_platforms
      where report_platforms.report_id = current_report.id
    ), '[]'::jsonb),
    'leadSources', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'key', report_lead_sources.slug,
          'name', report_lead_sources.name,
          'slug', report_lead_sources.slug,
          'sortOrder', report_lead_sources.sort_order,
          'currentValue', report_lead_sources.value,
          'previousValue', (
            select previous_sources.value
            from public.report_lead_sources as previous_sources
            where previous_sources.report_id = previous_report_id
              and (
                (
                  report_lead_sources.client_lead_source_id is not null
                  and previous_sources.client_lead_source_id = report_lead_sources.client_lead_source_id
                )
                or previous_sources.slug = report_lead_sources.slug
              )
            order by
              case
                when report_lead_sources.client_lead_source_id is not null
                  and previous_sources.client_lead_source_id = report_lead_sources.client_lead_source_id
                then 0
                else 1
              end
            limit 1
          )
        )
        order by report_lead_sources.sort_order, report_lead_sources.name
      )
      from public.report_lead_sources
      where report_lead_sources.report_id = current_report.id
    ), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.get_public_report_payload(text) from public, authenticated;
grant execute on function public.get_public_report_payload(text) to anon;
