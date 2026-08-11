create extension if not exists pgcrypto with schema extensions;

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  logo_url text,
  primary_color text,
  website text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint clients_name_not_blank check (btrim(name) <> ''),
  constraint clients_slug_format check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  constraint clients_primary_color_format check (
    primary_color is null or primary_color ~ '^#[0-9A-Fa-f]{6}$'
  )
);

create table public.platforms (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  category text not null,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  constraint platforms_name_not_blank check (btrim(name) <> ''),
  constraint platforms_slug_format check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  constraint platforms_category_check check (
    category in ('social', 'paid_media', 'analytics', 'local_business')
  )
);

create table public.client_platforms (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  platform_id uuid not null references public.platforms(id) on delete cascade,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint client_platforms_client_platform_unique unique (client_id, platform_id)
);

create table public.client_lead_sources (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  name text not null,
  slug text not null,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_lead_sources_name_not_blank check (btrim(name) <> ''),
  constraint client_lead_sources_slug_format check (
    slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'
  ),
  constraint client_lead_sources_client_slug_unique unique (client_id, slug)
);

create index client_platforms_client_id_idx
  on public.client_platforms (client_id);
create index client_platforms_platform_id_idx
  on public.client_platforms (platform_id);
create index client_lead_sources_client_sort_idx
  on public.client_lead_sources (client_id, sort_order, name);
create index clients_name_idx on public.clients (name);
create index platforms_active_sort_idx
  on public.platforms (is_active, sort_order, name);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public;
revoke execute on function public.set_updated_at() from anon, authenticated;

create trigger clients_set_updated_at
before update on public.clients
for each row execute function public.set_updated_at();

create trigger client_lead_sources_set_updated_at
before update on public.client_lead_sources
for each row execute function public.set_updated_at();

insert into public.platforms (name, slug, category, sort_order)
values
  ('Instagram', 'instagram', 'social', 10),
  ('Facebook', 'facebook', 'social', 20),
  ('LinkedIn', 'linkedin', 'social', 30),
  ('TikTok', 'tiktok', 'social', 40),
  ('Meta Ads', 'meta-ads', 'paid_media', 50),
  ('Google Ads', 'google-ads', 'paid_media', 60),
  ('Google Analytics', 'google-analytics', 'analytics', 70),
  ('Google Meu Negócio', 'google-meu-negocio', 'local_business', 80)
on conflict (slug) do update
set
  name = excluded.name,
  category = excluded.category,
  sort_order = excluded.sort_order;

alter table public.clients enable row level security;
alter table public.platforms enable row level security;
alter table public.client_platforms enable row level security;
alter table public.client_lead_sources enable row level security;

revoke all on table public.clients from anon;
revoke all on table public.platforms from anon;
revoke all on table public.client_platforms from anon;
revoke all on table public.client_lead_sources from anon;

grant select, insert, update, delete on table public.clients to authenticated;
grant select, insert, update, delete on table public.platforms to authenticated;
grant select, insert, update, delete on table public.client_platforms to authenticated;
grant select, insert, update, delete on table public.client_lead_sources to authenticated;

create policy "Authenticated users can manage clients"
on public.clients
for all
to authenticated
using (true)
with check (true);

create policy "Authenticated users can manage platforms"
on public.platforms
for all
to authenticated
using (true)
with check (true);

create policy "Authenticated users can manage client platforms"
on public.client_platforms
for all
to authenticated
using (true)
with check (true);

create policy "Authenticated users can manage client lead sources"
on public.client_lead_sources
for all
to authenticated
using (true)
with check (true);

insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'client-logos',
  'client-logos',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "Authenticated users can view client logos"
on storage.objects
for select
to authenticated
using (bucket_id = 'client-logos');

create policy "Authenticated users can upload client logos"
on storage.objects
for insert
to authenticated
with check (bucket_id = 'client-logos');

create policy "Authenticated users can update client logos"
on storage.objects
for update
to authenticated
using (bucket_id = 'client-logos')
with check (bucket_id = 'client-logos');

create policy "Authenticated users can delete client logos"
on storage.objects
for delete
to authenticated
using (bucket_id = 'client-logos');
