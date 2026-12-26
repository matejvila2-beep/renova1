-- Basic private client notes/tasks. No job, notification, or email is scheduled.
create table public.user_workspace_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('note','task')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null default '' check (char_length(body) <= 5000),
  due_at date,
  is_done boolean not null default false,
  created_at timestamptz not null default now(),
  constraint workspace_only_tasks_have_due_or_done check (item_type = 'task' or (due_at is null and not is_done))
);
create index user_workspace_items_owner_created_idx on public.user_workspace_items(user_id,created_at desc);
alter table public.user_workspace_items enable row level security;
revoke all on public.user_workspace_items from public, anon, authenticated;
grant select, delete on public.user_workspace_items to authenticated;
grant insert (item_type,title,body,due_at) on public.user_workspace_items to authenticated;
grant update (title,body,due_at,is_done) on public.user_workspace_items to authenticated;

create policy "Clients manage only their own private planner items"
on public.user_workspace_items for all to authenticated
using (
  user_id = (select auth.uid())
  and exists (select 1 from public.profiles where id=(select auth.uid()) and role='client')
)
with check (
  user_id = (select auth.uid())
  and exists (select 1 from public.profiles where id=(select auth.uid()) and role='client')
);
