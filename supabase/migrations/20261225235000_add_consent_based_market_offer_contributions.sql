-- Opt-in, anonymized line-item contributions from offers uploaded by clients.
-- No raw documents, client names, contractor names or contact details enter the market dataset.
create table if not exists public.market_external_quote_contributions (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null unique references public.external_quotes(id) on delete cascade,
  city text not null check (char_length(btrim(city)) between 1 and 100),
  property_type text,
  area_m2 numeric(10,2) check (area_m2 is null or area_m2 > 0),
  total_eur numeric(12,2) not null check (total_eur > 0),
  consented_at timestamptz not null,
  consent_version text not null default '2026-12-25-v1',
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (status = 'pending' and reviewed_at is null)
    or (status in ('approved','rejected') and reviewed_at is not null)
  )
);

create table if not exists public.market_external_quote_contribution_lines (
  id uuid primary key default gen_random_uuid(),
  contribution_id uuid not null references public.market_external_quote_contributions(id) on delete cascade,
  category text not null check (category in ('radovi','materijal','oprema','ostalo')),
  item_name text not null check (char_length(btrim(item_name)) between 2 and 160),
  unit text not null check (char_length(btrim(unit)) between 1 and 20),
  quantity numeric(12,3) not null check (quantity > 0),
  unit_price_eur numeric(12,2) not null check (unit_price_eur >= 0),
  line_total_eur numeric(12,2) not null check (line_total_eur >= 0),
  vat_rate_percent numeric(5,2) not null default 25 check (vat_rate_percent between 0 and 100),
  price_includes_vat boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists market_external_quote_contributions_review_idx
  on public.market_external_quote_contributions(status,created_at desc);
create index if not exists market_external_quote_lines_contribution_idx
  on public.market_external_quote_contribution_lines(contribution_id);
create index if not exists market_external_quote_lines_item_idx
  on public.market_external_quote_contribution_lines(category,item_name,unit);

alter table public.market_external_quote_contributions enable row level security;
alter table public.market_external_quote_contribution_lines enable row level security;
revoke all on public.market_external_quote_contributions from anon,authenticated,public;
revoke all on public.market_external_quote_contribution_lines from anon,authenticated,public;
grant select,update on public.market_external_quote_contributions to authenticated;
grant select on public.market_external_quote_contribution_lines to authenticated;
grant all on public.market_external_quote_contributions to service_role;
grant all on public.market_external_quote_contribution_lines to service_role;

drop policy if exists "Admins read external quote market contributions" on public.market_external_quote_contributions;
create policy "Admins read external quote market contributions"
  on public.market_external_quote_contributions for select
  to authenticated
  using ((select private.current_profile_role()) = 'admin'::public.user_role);

drop policy if exists "Admins review external quote market contributions" on public.market_external_quote_contributions;
create policy "Admins review external quote market contributions"
  on public.market_external_quote_contributions for update
  to authenticated
  using ((select private.current_profile_role()) = 'admin'::public.user_role)
  with check ((select private.current_profile_role()) = 'admin'::public.user_role);

drop policy if exists "Admins read external quote market contribution lines" on public.market_external_quote_contribution_lines;
create policy "Admins read external quote market contribution lines"
  on public.market_external_quote_contribution_lines for select
  to authenticated
  using ((select private.current_profile_role()) = 'admin'::public.user_role);

comment on table public.market_external_quote_contributions is
  'Client-consented anonymous market-price contribution from an externally uploaded offer; administrator approval is required before aggregation.';
comment on table public.market_external_quote_contribution_lines is
  'Manually entered line items from a consented external offer. Contains no names or contact details.';

-- Only approved offers are aggregated. Each distinct uploaded offer contributes
-- at most one sample per city/category/item/unit after a per-offer median.
create or replace view public.market_external_quote_rollups
with (security_invoker = true)
as
with per_offer as (
  select
    c.id as contribution_id,
    c.city,
    l.category,
    lower(regexp_replace(trim(l.item_name), '\\s+', ' ', 'g')) as item_name,
    l.unit,
    percentile_cont(0.5::double precision) within group (
      order by (case
        when l.price_includes_vat then l.unit_price_eur / (1 + l.vat_rate_percent / 100)
        else l.unit_price_eur
      end)::double precision
    ) as net_unit_price,
    max(c.created_at) as created_at
  from public.market_external_quote_contributions c
  join public.market_external_quote_contribution_lines l on l.contribution_id = c.id
  where c.status = 'approved'
    and l.quantity > 0
    and l.unit_price_eur >= 0
    and nullif(trim(l.item_name),'') is not null
    and nullif(trim(l.unit),'') is not null
  group by c.id,c.city,l.category,lower(regexp_replace(trim(l.item_name), '\\s+', ' ', 'g')),l.unit
)
select
  city,
  category,
  item_name,
  unit,
  'net'::text as price_basis,
  count(*)::integer as sample_count,
  round(percentile_cont(0.25::double precision) within group (order by net_unit_price::double precision)::numeric,2) as p25_eur,
  round(percentile_cont(0.50::double precision) within group (order by net_unit_price::double precision)::numeric,2) as median_eur,
  round(percentile_cont(0.75::double precision) within group (order by net_unit_price::double precision)::numeric,2) as p75_eur,
  max(created_at) as latest_quote_created_at
from per_offer
group by city,category,item_name,unit
having count(*) >= 5;

revoke all on public.market_external_quote_rollups from anon,authenticated,public;
grant select on public.market_external_quote_rollups to service_role;
