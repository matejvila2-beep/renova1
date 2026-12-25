create table if not exists public.user_workspace_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  item_type text not null check (item_type in ('note','task')),
  title text not null check (char_length(btrim(title)) between 1 and 160),
  body text not null default '' check (char_length(body) <= 5000),
  due_at timestamptz,
  is_done boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_workspace_items_task_due_check check (item_type <> 'task' or due_at is null or due_at > created_at - interval '1 day')
);
create index if not exists user_workspace_items_user_created_idx on public.user_workspace_items(user_id, created_at desc);
create index if not exists user_workspace_items_user_due_idx on public.user_workspace_items(user_id, due_at) where item_type = 'task' and is_done = false;

alter table public.user_workspace_items enable row level security;
revoke all on public.user_workspace_items from anon, public;
grant select, insert, update, delete on public.user_workspace_items to authenticated;
grant all on public.user_workspace_items to service_role;

create policy "Users read own workspace items" on public.user_workspace_items
for select to authenticated using ((select auth.uid()) = user_id);
create policy "Users create own workspace items" on public.user_workspace_items
for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Users update own workspace items" on public.user_workspace_items
for update to authenticated using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
create policy "Users delete own workspace items" on public.user_workspace_items
for delete to authenticated using ((select auth.uid()) = user_id);

create or replace function public.set_user_workspace_item_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  if new.item_type = 'task' and new.is_done and not old.is_done then
    new.completed_at = now();
  elsif not new.is_done then
    new.completed_at = null;
  end if;
  return new;
end;
$$;
revoke all on function public.set_user_workspace_item_updated_at() from public, anon, authenticated;
create trigger user_workspace_items_updated_at
before update on public.user_workspace_items
for each row execute function public.set_user_workspace_item_updated_at();
