begin;

-- Owner-only workspaces, entirely separate from published projects and inquiries.
create table public.diy_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  area_m2 numeric(8,2) check (area_m2 between 1 and 100000),
  budget_eur numeric(12,2) check (budget_eur between 0 and 100000000),
  estimate_min_eur numeric(12,2) check (estimate_min_eur between 0 and 100000000),
  estimate_max_eur numeric(12,2) check (estimate_max_eur between 0 and 100000000),
  target_days integer check (target_days between 1 and 3650),
  timing_scope text check (timing_scope in ('bath-standard','bath-complex','tile-ready')),
  timing_unknowns boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  check ((estimate_min_eur is null and estimate_max_eur is null) or
         (estimate_min_eur is not null and estimate_max_eur is not null and estimate_max_eur >= estimate_min_eur))
);
create index diy_plans_owner_created_idx on public.diy_plans(owner_id, created_at desc, id desc);

create table public.diy_plan_entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  plan_id uuid not null,
  kind text not null check (kind in ('task','note','issue','expense')),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  body text not null default '' check (char_length(body) <= 2000),
  is_done boolean not null default false,
  expense_eur numeric(12,2),
  expense_state text,
  created_at timestamptz not null default now(),
  foreign key (plan_id, owner_id) references public.diy_plans(id, owner_id) on delete cascade,
  check (kind in ('task','issue') or not is_done),
  check ((kind = 'expense' and expense_eur is not null and expense_eur > 0 and expense_eur <= 100000000
                          and expense_state is not null and expense_state in ('booked','paid'))
      or (kind <> 'expense' and expense_eur is null and expense_state is null))
);
create index diy_plan_entries_owner_plan_created_idx
  on public.diy_plan_entries(owner_id, plan_id, kind, created_at desc, id desc);

alter table public.diy_plans enable row level security;
alter table public.diy_plan_entries enable row level security;
revoke all on public.diy_plans, public.diy_plan_entries from public, anon, authenticated;
grant select on public.diy_plans to authenticated;
grant insert (title, area_m2, budget_eur, estimate_min_eur, estimate_max_eur, target_days, timing_scope, timing_unknowns) on public.diy_plans to authenticated;
grant update (title, area_m2, budget_eur, estimate_min_eur, estimate_max_eur, target_days, timing_scope, timing_unknowns) on public.diy_plans to authenticated;
grant select, delete on public.diy_plan_entries to authenticated;
grant insert (plan_id, kind, title, body, expense_eur, expense_state) on public.diy_plan_entries to authenticated;
grant update (title, body, is_done, expense_eur, expense_state) on public.diy_plan_entries to authenticated;

create policy "Signed-in clients own their DIY plans"
on public.diy_plans for all to authenticated
using (owner_id = (select auth.uid())
  and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and exists (select 1 from public.profiles where id=(select auth.uid()) and role='client'))
with check (owner_id = (select auth.uid())
  and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and exists (select 1 from public.profiles where id=(select auth.uid()) and role='client'));

create policy "Signed-in clients own entries of their own DIY plans"
on public.diy_plan_entries for all to authenticated
using (owner_id = (select auth.uid())
  and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and exists (select 1 from public.profiles where id=(select auth.uid()) and role='client'))
with check (owner_id = (select auth.uid())
  and (select auth.jwt() ->> 'is_anonymous') is distinct from 'true'
  and exists (select 1 from public.profiles where id=(select auth.uid()) and role='client'));

-- The query uses the caller's grants and RLS; there is no aggregate result for a foreign plan.
create function public.diy_plan_totals(wanted_plan uuid)
returns table (tasks_total bigint, tasks_done bigint, open_issues bigint, paid_eur numeric, booked_eur numeric)
language sql stable security invoker set search_path = ''
as $$
  select count(e.id) filter(where e.kind='task'),
         count(e.id) filter(where e.kind='task' and e.is_done),
         count(e.id) filter(where e.kind='issue' and not e.is_done),
         coalesce(sum(e.expense_eur) filter(where e.kind='expense' and e.expense_state='paid'),0),
         coalesce(sum(e.expense_eur) filter(where e.kind='expense' and e.expense_state='booked'),0)
  from public.diy_plans p
  left join public.diy_plan_entries e on e.plan_id=p.id and e.owner_id=p.owner_id
  where p.id=wanted_plan and p.owner_id=(select auth.uid())
  group by p.id
$$;
revoke execute on function public.diy_plan_totals(uuid) from public, anon, authenticated;
grant execute on function public.diy_plan_totals(uuid) to authenticated;

commit;
