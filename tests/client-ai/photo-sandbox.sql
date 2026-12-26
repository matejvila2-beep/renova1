-- Test/explicit sandbox setup only. Never apply to production or a shared database.
-- The empty actor allowlist denies all use until separately approved and populated.
create table renova_private.client_photo_test_actors(
 user_id uuid primary key references public.profiles(id) on delete cascade
);
create table renova_private.client_photo_test_attempts(
 user_id uuid not null references renova_private.client_photo_test_actors(user_id) on delete cascade,
 day_utc date not null,
 primary key(user_id,day_utc)
);
alter table renova_private.client_photo_test_actors enable row level security;
alter table renova_private.client_photo_test_attempts enable row level security;
revoke all on renova_private.client_photo_test_actors,renova_private.client_photo_test_attempts from public,anon,authenticated,service_role;

create function public.reserve_client_photo_test_attempt()
returns boolean language sql volatile security definer set search_path='' as $$
 with reservation as (
  insert into renova_private.client_photo_test_attempts(user_id,day_utc)
  select a.user_id,(pg_catalog.timezone('UTC',pg_catalog.now()))::date
  from renova_private.client_photo_test_actors a
  join auth.users u on u.id=a.user_id and u.email_confirmed_at is not null
  where a.user_id=(select auth.uid()) and public.has_client_ai_plan_premium(false)
  on conflict(user_id,day_utc) do nothing
  returning day_utc
 )
 select exists(select 1 from reservation);
$$;
revoke all on function public.reserve_client_photo_test_attempt() from public,anon,authenticated,service_role;
grant execute on function public.reserve_client_photo_test_attempt() to authenticated;
