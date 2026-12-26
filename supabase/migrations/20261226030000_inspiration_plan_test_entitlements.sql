-- Inspiration Premium is separate from calculator and contractor billing.
-- This migration cannot provision a live entitlement or enable test mode.
create schema if not exists renova_private;
revoke all on schema renova_private from public, anon, authenticated;
create table renova_private.inspiration_plan_test_environment (
 singleton boolean primary key default true check(singleton),
 livemode boolean not null default false check(not livemode)
);
create table renova_private.inspiration_plan_test_entitlements (
 user_id uuid primary key references public.profiles(id) on delete cascade,
 scope text not null default 'inspiration_plan' check(scope='inspiration_plan'),
 livemode boolean not null default false check(not livemode),
 status text not null check(status in ('active','held','revoked')),
 valid_from timestamptz not null,
 valid_until timestamptz not null check(valid_until>valid_from and valid_until<=valid_from+interval '366 days'),
 verified_at timestamptz not null default now()
);
alter table renova_private.inspiration_plan_test_environment enable row level security;
alter table renova_private.inspiration_plan_test_entitlements enable row level security;
revoke all on renova_private.inspiration_plan_test_environment,renova_private.inspiration_plan_test_entitlements from public,anon,authenticated,service_role;

create function public.has_inspiration_plan_premium(p_livemode boolean)
returns boolean language sql stable security definer set search_path='' as $$
 select p_livemode is false and exists (
   select 1 from renova_private.inspiration_plan_test_entitlements e
   join public.profiles p on p.id=e.user_id and p.role='client'
   join renova_private.inspiration_plan_test_environment m on m.singleton and m.livemode=e.livemode
   where e.user_id=(select auth.uid()) and e.scope='inspiration_plan' and not e.livemode and e.status='active'
     and e.verified_at<=now() and e.valid_from<=now() and e.valid_until>now()
 );
$$;
revoke all on function public.has_inspiration_plan_premium(boolean) from public,anon,authenticated,service_role;
grant execute on function public.has_inspiration_plan_premium(boolean) to authenticated;
