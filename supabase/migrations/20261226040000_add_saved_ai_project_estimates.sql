-- Store transparent AI-assisted cost/duration estimates and phase-level actuals.
create table if not exists public.project_estimates (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects(id) on delete cascade,
  created_by uuid not null references public.profiles(id) on delete restrict,
  model text,
  generation_method text not null check (generation_method in ('openai_structured','planning_template')),
  currency text not null default 'EUR' check (currency='EUR'),
  estimated_cost_min_eur numeric(14,2),
  estimated_cost_max_eur numeric(14,2),
  estimated_work_days_min integer,
  estimated_work_days_max integer,
  estimated_calendar_days_min integer,
  estimated_calendar_days_max integer,
  confidence text not null default 'low' check (confidence in ('low','medium','high')),
  assumptions text[] not null default '{}',
  exclusions text[] not null default '{}',
  phases jsonb not null default '[]'::jsonb check (jsonb_typeof(phases)='array'),
  price_sources jsonb not null default '[]'::jsonb check (jsonb_typeof(price_sources)='array'),
  input_snapshot jsonb not null default '{}'::jsonb check (jsonb_typeof(input_snapshot)='object'),
  generated_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint project_estimates_cost_range check (
    estimated_cost_min_eur is null or estimated_cost_min_eur >= 0
  ),
  constraint project_estimates_cost_order check (
    estimated_cost_max_eur is null or estimated_cost_min_eur is null or estimated_cost_max_eur >= estimated_cost_min_eur
  ),
  constraint project_estimates_work_days_order check (
    estimated_work_days_min is null or estimated_work_days_max is null or estimated_work_days_max >= estimated_work_days_min
  ),
  constraint project_estimates_calendar_days_order check (
    estimated_calendar_days_min is null or estimated_calendar_days_max is null or estimated_calendar_days_max >= estimated_calendar_days_min
  )
);

alter table public.project_tasks
  add column if not exists actual_start date,
  add column if not exists actual_end date,
  add column if not exists actual_cost_eur numeric(14,2),
  add column if not exists actual_notes text;

alter table public.project_tasks
  drop constraint if exists project_tasks_actual_date_order,
  add constraint project_tasks_actual_date_order
    check (actual_start is null or actual_end is null or actual_end >= actual_start),
  drop constraint if exists project_tasks_actual_cost_nonnegative,
  add constraint project_tasks_actual_cost_nonnegative
    check (actual_cost_eur is null or actual_cost_eur >= 0);

create index if not exists project_estimates_project_id_idx on public.project_estimates(project_id);
alter table public.project_estimates enable row level security;
revoke all on public.project_estimates from anon,authenticated,public;
grant select,insert,update on public.project_estimates to authenticated;
grant all on public.project_estimates to service_role;

drop policy if exists "Project participants read estimates" on public.project_estimates;
create policy "Project participants read estimates"
  on public.project_estimates for select to authenticated
  using (
    exists(select 1 from public.projects p where p.id=project_estimates.project_id and p.client_id=(select auth.uid()))
    or (select private.is_project_member(project_estimates.project_id))
    or (select private.current_profile_role())='admin'::public.user_role
  );

drop policy if exists "Clients create own project estimates" on public.project_estimates;
create policy "Clients create own project estimates"
  on public.project_estimates for insert to authenticated
  with check (
    created_by=(select auth.uid())
    and exists(select 1 from public.projects p where p.id=project_estimates.project_id and p.client_id=(select auth.uid()))
  );

drop policy if exists "Clients update own project estimates" on public.project_estimates;
create policy "Clients update own project estimates"
  on public.project_estimates for update to authenticated
  using (exists(select 1 from public.projects p where p.id=project_estimates.project_id and p.client_id=(select auth.uid())))
  with check (
    created_by=(select auth.uid())
    and exists(select 1 from public.projects p where p.id=project_estimates.project_id and p.client_id=(select auth.uid()))
  );

comment on table public.project_estimates is
  'Versioned-in-place estimate snapshot. AI proposes scope and phases; cost arithmetic is derived only from RENOVA benchmark records and missing prices stay unknown.';
comment on column public.project_tasks.actual_cost_eur is
  'Client-reported actual cost for this phase/task; not independently audited.';
comment on column public.project_tasks.actual_start is
  'Actual phase/task start date recorded after work begins.';
comment on column public.project_tasks.actual_end is
  'Actual phase/task end date recorded after work finishes.';
