-- Adds E-mail Marketing as a first-class platform with default metric templates.
-- Existing lead sources remain unchanged and independent from this platform.

alter table public.platforms
  drop constraint platforms_category_check;

alter table public.platforms
  add constraint platforms_category_check check (
    category in (
      'social',
      'paid_media',
      'analytics',
      'local_business',
      'email_marketing'
    )
  );

insert into public.platforms (name, slug, category, sort_order)
values ('E-mail Marketing', 'email-marketing', 'email_marketing', 90)
on conflict (slug) do update
set
  name = excluded.name,
  category = excluded.category,
  sort_order = excluded.sort_order,
  is_active = true;

insert into public.metric_templates (
  platform_id,
  name,
  slug,
  value_type,
  performance_direction,
  comparison_mode,
  decimal_places,
  sort_order
)
select
  platforms.id,
  seed.name,
  seed.metric_slug,
  seed.value_type,
  seed.performance_direction,
  'percentage',
  seed.decimal_places,
  seed.sort_order
from (
  values
    ('email-marketing', 'Entregues', 'entregues', 'integer', 'higher_is_better', 0, 10),
    ('email-marketing', 'Taxa de entrega', 'taxa-de-entrega', 'percentage', 'higher_is_better', 2, 20),
    ('email-marketing', 'Aberturas', 'aberturas', 'integer', 'higher_is_better', 0, 30),
    ('email-marketing', 'Taxa de abertura', 'taxa-de-abertura', 'percentage', 'higher_is_better', 2, 40),
    ('email-marketing', 'Cliques', 'cliques', 'integer', 'higher_is_better', 0, 50),
    ('email-marketing', 'Click-through rate', 'click-through-rate', 'percentage', 'higher_is_better', 2, 60),
    ('email-marketing', 'Conversões', 'conversoes', 'integer', 'higher_is_better', 0, 70),
    ('email-marketing', 'Taxa de conversão', 'taxa-de-conversao', 'percentage', 'higher_is_better', 2, 80),
    ('email-marketing', 'Cancelamentos de inscrição', 'cancelamentos-de-inscricao', 'integer', 'lower_is_better', 0, 90),
    ('email-marketing', 'Taxa de cancelamento de inscrições', 'taxa-de-cancelamento-de-inscricoes', 'percentage', 'lower_is_better', 2, 100)
) as seed (
  platform_slug,
  name,
  metric_slug,
  value_type,
  performance_direction,
  decimal_places,
  sort_order
)
join public.platforms on platforms.slug = seed.platform_slug
on conflict (platform_id, slug) do update
set
  name = excluded.name,
  value_type = excluded.value_type,
  performance_direction = excluded.performance_direction,
  comparison_mode = excluded.comparison_mode,
  decimal_places = excluded.decimal_places,
  sort_order = excluded.sort_order,
  is_active = true;

-- Backfill client metrics for clients that already had E-mail Marketing enabled.
insert into public.client_metrics (
  client_platform_id,
  metric_template_id,
  name,
  slug,
  value_type,
  performance_direction,
  comparison_mode,
  decimal_places,
  sort_order,
  is_active
)
select
  client_platforms.id,
  metric_templates.id,
  metric_templates.name,
  metric_templates.slug,
  metric_templates.value_type,
  metric_templates.performance_direction,
  metric_templates.comparison_mode,
  metric_templates.decimal_places,
  metric_templates.sort_order,
  metric_templates.is_active
from public.client_platforms
join public.platforms
  on platforms.id = client_platforms.platform_id
join public.metric_templates
  on metric_templates.platform_id = platforms.id
where platforms.slug = 'email-marketing'
  and metric_templates.is_active = true
on conflict (client_platform_id, slug) do nothing;
