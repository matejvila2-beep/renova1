-- Capture client-confirmed real project cost and duration for future RENOVA forecasts.
-- These are self-reported outcomes, not independently audited invoices or verified construction measurements.
create table if not exists public.project_actual_outcomes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects(id) on delete cascade,
  client_id uuid not null references public.profiles(id) on delete cascade,
  contractor_id uuid not null references public.profiles(id) on delete restrict,
  city text not null,
  property_type text not null,
  area_m2 numeric(10,2) not null check (area_m2 > 0),
  accepted_quote_total_eur numeric(14,2) not null check (accepted_quote_total_eur > 0),
  final_total_eur numeric(14,2) not null check (final_total_eur > 0),
  actual_start_date date not null,
  actual_end_date date not null,
  include_in_benchmarks boolean not null default false,
  consented_at timestamptz,
  consent_version text,
  source_type text not null default 'client_reported'
    check (source_type = 'client_reported'),
  created_at timestamptz not null default now(),
  constraint project_actual_outcomes_date_order
    check (actual_end_date >= actual_start_date),
  constraint project_actual_outcomes_consent_pair
    check (
      (include_in_benchmarks = false and consented_at is null and consent_version is null)
      or
      (include_in_benchmarks = true and consented_at is not null and consent_version = '2026-12-25-v1')
    )
);

create index if not exists project_actual_outcomes_public_rollup_idx
  on public.project_actual_outcomes(city,property_type,actual_end_date desc)
  where include_in_benchmarks = true;

alter table public.project_actual_outcomes enable row level security;
revoke all on public.project_actual_outcomes from anon,authenticated,public;
grant select on public.project_actual_outcomes to authenticated;
grant insert (project_id,actual_start_date,actual_end_date,final_total_eur,include_in_benchmarks,consented_at,consent_version)
  on public.project_actual_outcomes to authenticated;
grant all on public.project_actual_outcomes to service_role;

drop policy if exists "Clients read own project actual outcomes" on public.project_actual_outcomes;
create policy "Clients read own project actual outcomes"
  on public.project_actual_outcomes for select
  to authenticated
  using (client_id = (select auth.uid()));

drop policy if exists "Admins read project actual outcomes" on public.project_actual_outcomes;
create policy "Admins read project actual outcomes"
  on public.project_actual_outcomes for select
  to authenticated
  using ((select private.current_profile_role()) = 'admin'::public.user_role);

drop policy if exists "Clients submit own completed project actual outcomes" on public.project_actual_outcomes;
create policy "Clients submit own completed project actual outcomes"
  on public.project_actual_outcomes for insert
  to authenticated
  with check (
    client_id = (select auth.uid())
    and exists (
      select 1 from public.projects p
      where p.id = project_actual_outcomes.project_id
        and p.client_id = (select auth.uid())
        and p.status = 'completed'
    )
    and exists (
      select 1 from public.quotes q
      where q.project_id = project_actual_outcomes.project_id
        and q.contractor_id = project_actual_outcomes.contractor_id
        and q.status = 'accepted'
    )
  );

create or replace function private.capture_project_actual_outcome_context()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  project_row record;
  accepted_row record;
begin
  if auth.uid() is null then
    raise exception 'Only an authenticated project client can submit actual project outcomes.';
  end if;
  new.client_id := auth.uid();

  select p.client_id,p.city,p.property_type,p.area_m2,p.status
    into project_row
  from public.projects p
  where p.id = new.project_id;

  if not found or project_row.client_id is distinct from auth.uid() or project_row.status <> 'completed' then
    raise exception 'Only the client of a completed project can submit actual outcomes.';
  end if;

  select q.contractor_id,q.total_eur
    into accepted_row
  from public.quotes q
  where q.project_id = new.project_id and q.status = 'accepted'
  order by q.created_at desc
  limit 1;

  if not found then
    raise exception 'A completed project must have an accepted contractor quote.';
  end if;

  if new.actual_end_date < new.actual_start_date then
    raise exception 'Actual end date cannot be before actual start date.';
  end if;

  new.client_id := auth.uid();
  new.contractor_id := accepted_row.contractor_id;
  new.city := project_row.city;
  new.property_type := project_row.property_type;
  new.area_m2 := project_row.area_m2;
  new.accepted_quote_total_eur := accepted_row.total_eur;
  new.source_type := 'client_reported';

  if new.include_in_benchmarks then
    if new.consented_at is null or new.consent_version <> '2026-12-25-v1' then
      raise exception 'Explicit consent to anonymous benchmarks is required.';
    end if;
  else
    new.consented_at := null;
    new.consent_version := null;
  end if;

  return new;
end;
$$;

revoke all on function private.capture_project_actual_outcome_context() from public,anon,authenticated;
drop trigger if exists capture_project_actual_outcome_context on public.project_actual_outcomes;
create trigger capture_project_actual_outcome_context
  before insert on public.project_actual_outcomes
  for each row execute function private.capture_project_actual_outcome_context();

-- Only broad anonymized cohorts are public; at least five separate projects
-- are required for every city / property type / area band.
create or replace view public.project_actual_outcome_rollups
with (security_invoker = true)
as
with normalized as (
  select
    city,
    property_type,
    case
      when area_m2 <= 50 then '0–50 m²'
      when area_m2 <= 100 then '51–100 m²'
      when area_m2 <= 150 then '101–150 m²'
      else '150+ m²'
    end as area_band,
    area_m2,
    final_total_eur,
    accepted_quote_total_eur,
    (actual_end_date - actual_start_date + 1)::integer as duration_days,
    final_total_eur / nullif(area_m2,0) as final_eur_per_m2,
    accepted_quote_total_eur / nullif(area_m2,0) as accepted_eur_per_m2,
    (final_total_eur - accepted_quote_total_eur) / nullif(accepted_quote_total_eur,0) * 100 as cost_variance_percent,
    project_id
  from public.project_actual_outcomes
  where include_in_benchmarks = true
)
select
  city,
  property_type,
  area_band,
  count(distinct project_id)::integer as sample_count,
  round(percentile_cont(0.25) within group (order by final_eur_per_m2)::numeric,2) as final_cost_per_m2_p25,
  round(percentile_cont(0.50) within group (order by final_eur_per_m2)::numeric,2) as final_cost_per_m2_median,
  round(percentile_cont(0.75) within group (order by final_eur_per_m2)::numeric,2) as final_cost_per_m2_p75,
  round(percentile_cont(0.50) within group (order by duration_days)::numeric,0) as duration_days_median,
  round(percentile_cont(0.25) within group (order by duration_days)::numeric,0) as duration_days_p25,
  round(percentile_cont(0.75) within group (order by duration_days)::numeric,0) as duration_days_p75,
  round(percentile_cont(0.50) within group (order by cost_variance_percent)::numeric,2) as cost_variance_percent_median
from normalized
group by city,property_type,area_band
having count(distinct project_id) >= 5;

revoke all on public.project_actual_outcome_rollups from anon,authenticated,public;
grant select on public.project_actual_outcome_rollups to service_role;

comment on table public.project_actual_outcomes is
  'Client-confirmed, self-reported final cost and duration. Never describe these values as independently audited.';
comment on view public.project_actual_outcome_rollups is
  'Anonymized city/property/area cohorts with at least five opted-in completed projects.';
