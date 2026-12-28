-- Foundation only: no entitlement, scope row, payment integration or activation created.
create schema if not exists renova_private;
revoke all on schema renova_private from public, anon, authenticated;
create table if not exists renova_private.client_calculator_environment (
  singleton boolean primary key default true check(singleton),
  livemode boolean not null
);
create table if not exists renova_private.client_calculator_entitlements (
  user_id uuid not null references public.profiles(id) on delete cascade,
  livemode boolean not null,
  feature text not null default 'calculator_advanced' check(feature='calculator_advanced'),
  provider_payment_id text not null check(length(provider_payment_id) between 8 and 100 and provider_payment_id ~ '^[A-Za-z0-9_]+$'),
  status text not null check(status in ('active','held','revoked')),
  valid_from timestamptz not null,
  valid_until timestamptz not null check(valid_until > valid_from and valid_until <= valid_from + interval '366 days'),
  verified_at timestamptz not null default now(),
  primary key(user_id,livemode,feature),
  unique (livemode,provider_payment_id)
);
revoke all on renova_private.client_calculator_environment, renova_private.client_calculator_entitlements from public, anon, authenticated;
grant usage on schema renova_private to service_role;
grant select on renova_private.client_calculator_environment to service_role;
grant select,insert,update on renova_private.client_calculator_entitlements to service_role;

-- The caller cannot supply a user id or scope. The expected mode is always a server constant or caller choice
-- which must also match the trusted database environment and only exposes the signed-in user's own boolean.
create or replace function public.has_client_calculator_premium(p_livemode boolean)
returns boolean language sql stable security definer set search_path=''
as $$
 select exists (
   select 1
     from renova_private.client_calculator_entitlements e
     join renova_private.client_calculator_environment mode on mode.singleton and mode.livemode=e.livemode
     join public.profiles p on p.id=e.user_id and p.role='client'
    where e.user_id=(select auth.uid()) and e.livemode=p_livemode and e.feature='calculator_advanced'
      and e.status='active' and e.verified_at<=now() and e.valid_from<=now() and e.valid_until>now()
 );
$$;
revoke execute on function public.has_client_calculator_premium(boolean) from public,anon;
grant execute on function public.has_client_calculator_premium(boolean) to authenticated;
