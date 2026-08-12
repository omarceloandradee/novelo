-- Consolidated reports are an independent layer over immutable monthly reports.
-- The composite key below is technical only: it enables database-enforced
-- same-client integrity for consolidated report items.
alter table public.reports
  add constraint reports_id_client_unique unique (id, client_id);

create table public.consolidated_reports (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  title text not null,
  status text not null default 'draft',
  client_name_snapshot text not null,
  client_logo_url_snapshot text,
  client_primary_color_snapshot text,
  client_website_snapshot text,
  published_payload jsonb,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint consolidated_reports_title_check
    check (char_length(title) <= 160 and btrim(title) <> ''),
  constraint consolidated_reports_status_check
    check (status in ('draft', 'published')),
  constraint consolidated_reports_client_name_snapshot_check
    check (btrim(client_name_snapshot) <> ''),
  constraint consolidated_reports_client_primary_color_snapshot_check
    check (
      client_primary_color_snapshot is null
      or client_primary_color_snapshot ~* '^#[0-9a-f]{6}$'
    ),
  constraint consolidated_reports_published_snapshot_check
    check (
      status <> 'published'
      or (published_payload is not null and published_at is not null)
    ),
  constraint consolidated_reports_id_client_unique unique (id, client_id)
);

create table public.consolidated_report_items (
  consolidated_report_id uuid not null,
  report_id uuid not null,
  client_id uuid not null,
  created_at timestamptz not null default now(),
  constraint consolidated_report_items_pkey
    primary key (consolidated_report_id, report_id),
  constraint consolidated_report_items_consolidated_report_client_fkey
    foreign key (consolidated_report_id, client_id)
    references public.consolidated_reports(id, client_id)
    on delete cascade,
  constraint consolidated_report_items_report_client_fkey
    foreign key (report_id, client_id)
    references public.reports(id, client_id)
    on delete restrict
);

create table public.consolidated_report_public_links (
  id uuid primary key default gen_random_uuid(),
  consolidated_report_id uuid not null
    references public.consolidated_reports(id) on delete cascade,
  token text not null,
  is_active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revoked_at timestamptz,
  constraint consolidated_report_public_links_consolidated_report_unique
    unique (consolidated_report_id),
  constraint consolidated_report_public_links_token_unique unique (token),
  constraint consolidated_report_public_links_token_format_check
    check (token ~ '^[A-Za-z0-9_-]{43,128}$'),
  constraint consolidated_report_public_links_revocation_check
    check (is_active or revoked_at is not null)
);

create trigger consolidated_reports_set_updated_at
before update on public.consolidated_reports
for each row execute function public.set_updated_at();

create trigger consolidated_report_public_links_set_updated_at
before update on public.consolidated_report_public_links
for each row execute function public.set_updated_at();

create index consolidated_reports_client_status_created_at_idx
  on public.consolidated_reports (client_id, status, created_at desc);

create index consolidated_report_items_report_id_idx
  on public.consolidated_report_items (report_id);

alter table public.consolidated_reports enable row level security;
alter table public.consolidated_report_items enable row level security;
alter table public.consolidated_report_public_links enable row level security;

revoke all privileges on table public.consolidated_reports
from authenticated, anon, public;
revoke all privileges on table public.consolidated_report_items
from authenticated, anon, public;
revoke all privileges on table public.consolidated_report_public_links
from authenticated, anon, public;

grant select, insert, update, delete
on table public.consolidated_reports
to authenticated;
grant select, insert, delete
on table public.consolidated_report_items
to authenticated;
grant select, insert, update
on table public.consolidated_report_public_links
to authenticated;

create policy "Active app users can manage consolidated reports"
on public.consolidated_reports for all to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));

create policy "Active app users can manage consolidated report items"
on public.consolidated_report_items for all to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));

create policy "Active app users can manage consolidated report public links"
on public.consolidated_report_public_links for all to authenticated
using ((select private.is_active_app_user()))
with check ((select private.is_active_app_user()));

create or replace function public.get_public_consolidated_report_payload(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  consolidated_payload jsonb;
begin
  if p_token is null or p_token !~ '^[A-Za-z0-9_-]{43,128}$' then
    return null;
  end if;

  select consolidated_reports.published_payload
  into consolidated_payload
  from public.consolidated_report_public_links as public_links
  join public.consolidated_reports as consolidated_reports
    on consolidated_reports.id = public_links.consolidated_report_id
  where public_links.token = p_token
    and public_links.is_active = true
    and public_links.revoked_at is null
    and (public_links.expires_at is null or public_links.expires_at > now())
    and consolidated_reports.status = 'published'
    and consolidated_reports.published_payload is not null;

  if not found then
    return null;
  end if;

  return consolidated_payload;
end;
$$;

revoke all on function public.get_public_consolidated_report_payload(text)
from public, authenticated;
grant execute on function public.get_public_consolidated_report_payload(text)
to anon;
