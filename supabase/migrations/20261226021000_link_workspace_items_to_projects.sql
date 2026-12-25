alter table public.user_workspace_items
  add column if not exists project_id uuid references public.projects(id) on delete set null;

create index if not exists user_workspace_items_project_idx
  on public.user_workspace_items(project_id, created_at desc)
  where project_id is not null;

drop policy if exists "Users create own workspace items" on public.user_workspace_items;
drop policy if exists "Users update own workspace items" on public.user_workspace_items;

create policy "Users create own workspace items"
on public.user_workspace_items
for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and (
    project_id is null
    or exists (
      select 1 from public.projects p
      where p.id = user_workspace_items.project_id
        and p.client_id = (select auth.uid())
    )
  )
);

create policy "Users update own workspace items"
on public.user_workspace_items
for update to authenticated
using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and (
    project_id is null
    or exists (
      select 1 from public.projects p
      where p.id = user_workspace_items.project_id
        and p.client_id = (select auth.uid())
    )
  )
);
