-- Apply to a disposable Phase 03 schema before applying the Phase 04 migrations.
insert into public.clients (id, name, slug)
values ('10000000-0000-4000-8000-000000000001', 'Cliente legado sintético', 'cliente-legado-sintetico');

insert into public.reports (id, client_id, period_start, status, client_name_snapshot)
values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', '2025-01-01', 'published', 'Cliente legado sintético'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', '2025-02-01', 'published', 'Cliente legado sintético'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', '2025-03-01', 'complete', 'Cliente legado sintético');

insert into public.report_public_links (report_id, token, is_active, revoked_at, expires_at)
values
  ('20000000-0000-4000-8000-000000000001', repeat('A', 43), true, null, now() + interval '1 day'),
  ('20000000-0000-4000-8000-000000000002', repeat('B', 43), true, now(), null),
  ('20000000-0000-4000-8000-000000000003', repeat('C', 43), true, null, null);

with fixture(id, version, title) as (values
  ('30000000-0000-4000-8000-000000000001'::uuid, 1, 'Legado V1'),
  ('30000000-0000-4000-8000-000000000002'::uuid, 2, 'Legado V2')
), client as (
  select '{"name":"Cliente legado sintético","logoPath":null,"primaryColor":null,"website":null}'::jsonb as snapshot
), periods(period_start, previous_period_start) as (values
  ('2025-01-01', '2024-12-01'), ('2025-02-01', '2025-01-01')
)
insert into public.consolidated_reports (id, client_id, title, status, client_name_snapshot, published_payload, published_at)
select id, '10000000-0000-4000-8000-000000000001', title, 'published', 'Cliente legado sintético',
  jsonb_build_object(
    'version', version, 'title', title, 'client', snapshot,
    'periodRange', jsonb_build_object('start', '2025-01-01', 'end', '2025-02-01'),
    'includedPeriods', (select jsonb_agg(period_start order by period_start) from periods),
    'reports', (
      select jsonb_agg(jsonb_build_object(
        'periodStart', period_start, 'previousPeriodStart', previous_period_start,
        'previousReportExists', false, 'client', snapshot,
        'platforms', '[]'::jsonb, 'leadSources', '[]'::jsonb
      ) order by period_start) from periods
    )
  ), now()
from fixture cross join client;

insert into public.consolidated_report_public_links (consolidated_report_id, token, is_active, revoked_at)
values
  ('30000000-0000-4000-8000-000000000001', repeat('D', 43), true, null),
  ('30000000-0000-4000-8000-000000000002', repeat('E', 43), true, null);
