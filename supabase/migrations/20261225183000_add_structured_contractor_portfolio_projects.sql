-- Structured public showcases for completed contractor renovation projects.
create table if not exists public.contractor_portfolio_projects (
  id uuid primary key default gen_random_uuid(),
  contractor_id uuid not null references public.contractor_profiles(user_id) on delete cascade,
  title text not null,
  work_type text not null,
  city text not null,
  description text not null,
  area_m2 numeric(10,2),
  completed_on date,
  materials text[] not null default '{}',
  budget_label text,
  photo_paths text[] not null default '{}',
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contractor_portfolio_title_length check (char_length(btrim(title)) between 4 and 120),
  constraint contractor_portfolio_type_length check (char_length(btrim(work_type)) between 2 and 80),
  constraint contractor_portfolio_city_length check (char_length(btrim(city)) between 2 and 100),
  constraint contractor_portfolio_description_length check (char_length(btrim(description)) between 20 and 2400),
  constraint contractor_portfolio_area_positive check (area_m2 is null or area_m2 between 1 and 100000),
  constraint contractor_portfolio_materials_count check (cardinality(materials) <= 20),
  constraint contractor_portfolio_photos_count check (cardinality(photo_paths) between 1 and 8),
  constraint contractor_portfolio_budget_label_length check (budget_label is null or char_length(budget_label) <= 80)
);

create index if not exists contractor_portfolio_public_created_idx
  on public.contractor_portfolio_projects (created_at desc) where is_published = true;
create index if not exists contractor_portfolio_contractor_created_idx
  on public.contractor_portfolio_projects (contractor_id, created_at desc);

alter table public.contractor_portfolio_projects enable row level security;
revoke all on public.contractor_portfolio_projects from anon, public;
grant select on public.contractor_portfolio_projects to anon, authenticated;
grant insert, update, delete on public.contractor_portfolio_projects to authenticated;

drop policy if exists "Public read published contractor portfolio projects" on public.contractor_portfolio_projects;
create policy "Public read published contractor portfolio projects"
  on public.contractor_portfolio_projects for select to anon, authenticated
  using (is_published = true);

drop policy if exists "Contractors read own portfolio projects" on public.contractor_portfolio_projects;
create policy "Contractors read own portfolio projects"
  on public.contractor_portfolio_projects for select to authenticated
  using (contractor_id = (select auth.uid()));

drop policy if exists "Contractors create own portfolio projects" on public.contractor_portfolio_projects;
create policy "Contractors create own portfolio projects"
  on public.contractor_portfolio_projects for insert to authenticated
  with check (
    contractor_id = (select auth.uid())
    and (select private.current_profile_role()) = 'contractor'::user_role
  );

drop policy if exists "Contractors update own portfolio projects" on public.contractor_portfolio_projects;
create policy "Contractors update own portfolio projects"
  on public.contractor_portfolio_projects for update to authenticated
  using (contractor_id = (select auth.uid()) and (select private.current_profile_role()) = 'contractor'::user_role)
  with check (contractor_id = (select auth.uid()) and (select private.current_profile_role()) = 'contractor'::user_role);

drop policy if exists "Contractors delete own portfolio projects" on public.contractor_portfolio_projects;
create policy "Contractors delete own portfolio projects"
  on public.contractor_portfolio_projects for delete to authenticated
  using (contractor_id = (select auth.uid()) and (select private.current_profile_role()) = 'contractor'::user_role);
