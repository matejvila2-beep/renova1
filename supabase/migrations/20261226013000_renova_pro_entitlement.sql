-- No entitlement until both verified subscription mode and isolated environment are configured.
alter table public.contractor_subscriptions add column if not exists stripe_livemode boolean;
create schema if not exists renova_private;
revoke all on schema renova_private from public, anon, authenticated;
create table if not exists renova_private.billing_entitlement_environment (
  singleton boolean primary key default true check (singleton),
  livemode boolean not null
);
revoke all on renova_private.billing_entitlement_environment from public, anon, authenticated;
create or replace function public.has_contractor_pro()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
      from public.contractor_subscriptions s
      join public.profiles p on p.id = s.contractor_id
      join renova_private.billing_entitlement_environment e on e.singleton and e.livemode = s.stripe_livemode
     where s.contractor_id = (select auth.uid())
       and p.role = 'contractor' and s.plan = 'pro'
       and s.status = 'active' and s.current_period_end > now()
       and s.stripe_subscription_id is not null
  );
$$;
revoke execute on function public.has_contractor_pro() from public, anon;
grant execute on function public.has_contractor_pro() to authenticated;
