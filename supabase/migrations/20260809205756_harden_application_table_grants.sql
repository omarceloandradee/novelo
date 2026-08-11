-- Harden existing application-table grants. RLS remains the row-level layer.
revoke all privileges on table public.clients from authenticated, anon, public;
grant select, insert, update on table public.clients to authenticated;

revoke all privileges on table public.platforms from authenticated, anon, public;
grant select on table public.platforms to authenticated;

revoke all privileges on table public.client_platforms from authenticated, anon, public;
grant select, insert, update, delete on table public.client_platforms to authenticated;

revoke all privileges on table public.client_lead_sources from authenticated, anon, public;
grant select, insert, update, delete on table public.client_lead_sources to authenticated;

revoke all privileges on table public.metric_templates from authenticated, anon, public;
grant select on table public.metric_templates to authenticated;

revoke all privileges on table public.client_metrics from authenticated, anon, public;
grant select, insert, update, delete on table public.client_metrics to authenticated;

revoke all privileges on table public.reports from authenticated, anon, public;
grant select, insert, update, delete on table public.reports to authenticated;

revoke all privileges on table public.report_platforms from authenticated, anon, public;
grant select, insert on table public.report_platforms to authenticated;

revoke all privileges on table public.report_metrics from authenticated, anon, public;
grant select, insert, update on table public.report_metrics to authenticated;

revoke all privileges on table public.report_lead_sources from authenticated, anon, public;
grant select, insert, update on table public.report_lead_sources to authenticated;

revoke all privileges on table public.report_public_links from authenticated, anon, public;
grant select, insert, update on table public.report_public_links to authenticated;

revoke all privileges on table public.user_profiles from authenticated, anon, public;
grant select, insert, update on table public.user_profiles to authenticated;

revoke all privileges on table public.user_access from authenticated, anon, public;
grant select on table public.user_access to authenticated;

alter default privileges for role postgres in schema public
  revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public
  revoke all on sequences from anon, authenticated;

-- PostgreSQL grants EXECUTE on new functions to PUBLIC globally by default.
alter default privileges for role postgres
  revoke execute on functions from public;

-- Remove explicit schema-level defaults for the client-facing roles as well.
alter default privileges for role postgres in schema public
  revoke execute on functions from anon, authenticated;
