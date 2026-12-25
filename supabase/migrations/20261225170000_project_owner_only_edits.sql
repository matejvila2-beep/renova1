-- Project owners control all project execution data. Contractors may read project
-- details, exchange messages and submit quotes, but cannot edit the client's plan.
begin;

drop policy if exists "Project participants add tasks" on public.project_tasks;
create policy "Only project owner adds tasks" on public.project_tasks
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (select 1 from public.projects p
    where p.id = project_tasks.project_id and p.client_id = (select auth.uid()))
);

drop policy if exists "Project participants delete tasks" on public.project_tasks;
create policy "Only project owner deletes tasks" on public.project_tasks
for delete to authenticated
using (exists (select 1 from public.projects p
  where p.id = project_tasks.project_id and p.client_id = (select auth.uid())));

drop policy if exists "Project participants update tasks" on public.project_tasks;
create policy "Only project owner updates tasks" on public.project_tasks
for update to authenticated
using (exists (select 1 from public.projects p
  where p.id = project_tasks.project_id and p.client_id = (select auth.uid())))
with check (exists (select 1 from public.projects p
  where p.id = project_tasks.project_id and p.client_id = (select auth.uid())));

drop policy if exists "Members add updates" on public.project_updates;
create policy "Only project owner adds updates" on public.project_updates
for insert to authenticated
with check (
  author_id = (select auth.uid())
  and exists (select 1 from public.projects p
    where p.id = project_updates.project_id and p.client_id = (select auth.uid()))
);

drop policy if exists "Project members can add expenses" on public.project_expenses;
create policy "Only project owner adds expenses" on public.project_expenses
for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (select 1 from public.projects p
    where p.id = project_expenses.project_id and p.client_id = (select auth.uid()))
);

drop policy if exists "Expense authors can update their entries" on public.project_expenses;
create policy "Only project owner updates expenses" on public.project_expenses
for update to authenticated
using (exists (select 1 from public.projects p
  where p.id = project_expenses.project_id and p.client_id = (select auth.uid())))
with check (exists (select 1 from public.projects p
  where p.id = project_expenses.project_id and p.client_id = (select auth.uid())));

drop policy if exists "Expense authors can delete their entries" on public.project_expenses;
create policy "Only project owner deletes expenses" on public.project_expenses
for delete to authenticated
using (exists (select 1 from public.projects p
  where p.id = project_expenses.project_id and p.client_id = (select auth.uid())));

drop policy if exists "Project members upload project photos" on storage.objects;
create policy "Only project owner uploads project photos" on storage.objects
for insert to authenticated
with check (
  bucket_id = 'project-photos'
  and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  and exists (select 1 from public.projects p
    where p.id = ((storage.foldername(name))[1])::uuid and p.client_id = (select auth.uid()))
);

drop policy if exists "Project members delete project photos" on storage.objects;
create policy "Only project owner deletes project photos" on storage.objects
for delete to authenticated
using (
  bucket_id = 'project-photos'
  and (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  and exists (select 1 from public.projects p
    where p.id = ((storage.foldername(name))[1])::uuid and p.client_id = (select auth.uid()))
);

commit;
