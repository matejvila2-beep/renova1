-- Store normalized estimate inputs on tasks and learn from consented, completed project phases.
alter table public.project_tasks
  add column if not exists estimate_category text,
  add column if not exists estimate_unit text,
  add column if not exists estimate_quantity numeric(12,3),
  add column if not exists estimated_cost_min_eur numeric(14,2),
  add column if not exists estimated_cost_max_eur numeric(14,2),
  add column if not exists estimated_work_days_min integer,
  add column if not exists estimated_work_days_max integer,
  add column if not exists waiting_min_days integer not null default 0,
  add column if not exists waiting_max_days integer not null default 0;

alter table public.project_tasks
  drop constraint if exists project_tasks_estimate_quantity_positive,
  add constraint project_tasks_estimate_quantity_positive
    check (estimate_quantity is null or estimate_quantity > 0),
  drop constraint if exists project_tasks_estimate_cost_order,
  add constraint project_tasks_estimate_cost_order
    check (estimated_cost_min_eur is null or estimated_cost_max_eur is null or estimated_cost_max_eur >= estimated_cost_min_eur),
  drop constraint if exists project_tasks_estimate_duration_order,
  add constraint project_tasks_estimate_duration_order
    check (estimated_work_days_min is null or estimated_work_days_max is null or estimated_work_days_max >= estimated_work_days_min),
  drop constraint if exists project_tasks_waiting_days_order,
  add constraint project_tasks_waiting_days_order
    check (waiting_max_days >= waiting_min_days and waiting_min_days >= 0);

create index if not exists project_tasks_phase_learning_idx
  on public.project_tasks(project_id,estimate_category,estimate_unit)
  where actual_start is not null and actual_end is not null and actual_cost_eur is not null;

-- The view only learns from phase records attached to completed projects
-- whose clients explicitly opted into anonymized benchmarks. A cohort needs
-- at least five distinct projects before it can influence future forecasts.
create or replace view public.project_phase_actual_rollups
with (security_invoker = true)
as
with phase_samples as (
  select
    p.city,
    p.property_type,
    case
      when p.area_m2 <= 50 then '0–50 m²'
      when p.area_m2 <= 100 then '51–100 m²'
      when p.area_m2 <= 150 then '101–150 m²'
      else '150+ m²'
    end as area_band,
    t.phase,
    t.estimate_category as category,
    t.estimate_unit as unit,
    t.project_id,
    t.estimate_quantity as quantity,
    (t.actual_end - t.actual_start + 1)::numeric as actual_days,
    t.actual_cost_eur / nullif(t.estimate_quantity,0) as actual_cost_per_unit,
    t.estimate_quantity / nullif((t.actual_end - t.actual_start + 1)::numeric,0) as units_per_workday
  from public.project_tasks t
  join public.projects p on p.id=t.project_id
  join public.project_actual_outcomes o on o.project_id=p.id
  where o.include_in_benchmarks=true
    and p.status='completed'
    and t.estimate_category is not null
    and t.estimate_unit is not null
    and t.estimate_quantity>0
    and t.actual_start is not null
    and t.actual_end is not null
    and t.actual_end>=t.actual_start
    and t.actual_cost_eur is not null
    and t.actual_cost_eur>0
)
select
  city,
  property_type,
  area_band,
  phase,
  category,
  unit,
  count(distinct project_id)::integer as sample_count,
  round(percentile_cont(0.25) within group (order by units_per_workday)::numeric,3) as units_per_workday_p25,
  round(percentile_cont(0.50) within group (order by units_per_workday)::numeric,3) as units_per_workday_median,
  round(percentile_cont(0.75) within group (order by units_per_workday)::numeric,3) as units_per_workday_p75,
  round(percentile_cont(0.25) within group (order by actual_cost_per_unit)::numeric,2) as actual_cost_per_unit_p25,
  round(percentile_cont(0.50) within group (order by actual_cost_per_unit)::numeric,2) as actual_cost_per_unit_median,
  round(percentile_cont(0.75) within group (order by actual_cost_per_unit)::numeric,2) as actual_cost_per_unit_p75,
  round(percentile_cont(0.50) within group (order by actual_days)::numeric,1) as actual_days_median
from phase_samples
group by city,property_type,area_band,phase,category,unit
having count(distinct project_id)>=5;

revoke all on public.project_phase_actual_rollups from anon,authenticated,public;
grant select on public.project_phase_actual_rollups to service_role;

comment on view public.project_phase_actual_rollups is
  'Anonymized, consent-based completed phase performance. At least five separate projects per city/property/area/phase/category/unit. Actual cost basis is client-reported and may include VAT; do not merge with net price benchmarks.';
