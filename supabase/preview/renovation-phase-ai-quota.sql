-- Optional sandbox-only fixture. Do not apply to production.
create schema if not exists renova_private;
create table if not exists renova_private.phase_preview_quota (
  user_id uuid not null references auth.users(id) on delete cascade,
  quota_day date not null,
  used integer not null check (used between 1 and 3),
  primary key(user_id, quota_day)
);
alter table renova_private.phase_preview_quota enable row level security;
revoke all on renova_private.phase_preview_quota from public, anon, authenticated;
create or replace function public.reserve_renova_phase_preview(p_user_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles p where p.id=p_user_id and p.role::text='client') then return false; end if;
  insert into renova_private.phase_preview_quota as q (user_id,quota_day,used)
    values (p_user_id,(pg_catalog.now() at time zone 'Europe/Zagreb')::date,1)
  on conflict (user_id,quota_day) do update set used=q.used+1 where q.used<3;
  return found;
end
$$;
revoke all on function public.reserve_renova_phase_preview(uuid) from public, anon, authenticated;
grant execute on function public.reserve_renova_phase_preview(uuid) to service_role;
