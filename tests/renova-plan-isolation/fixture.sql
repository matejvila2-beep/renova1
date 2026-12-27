-- Test fixture only. Mirrors the current sandbox entitlement check, never call Stripe.
create schema renova_private;
alter table public.contractor_subscriptions add column stripe_livemode boolean not null default false;
create table renova_private.billing_entitlement_environment (singleton boolean primary key check(singleton),livemode boolean not null);
insert into renova_private.billing_entitlement_environment values(true,false);
create table renova_private.billing_pro_risk_holds (livemode boolean, contractor_id uuid,stripe_customer_id text,stripe_subscription_id text,period_start timestamptz,period_end timestamptz);
create function public.has_contractor_pro() returns boolean language sql stable security definer set search_path='' as $$
 select exists (
    select 1 from public.contractor_subscriptions s
      join public.profiles p on p.id=s.contractor_id
      join renova_private.billing_entitlement_environment e on e.singleton and e.livemode=s.stripe_livemode
     where s.contractor_id=(select auth.uid()) and p.role='contractor' and s.plan='pro'
       and s.status='active' and s.current_period_end>now() and s.stripe_subscription_id is not null
       and not exists (
          select 1 from renova_private.billing_pro_risk_holds h
          where h.livemode=s.stripe_livemode and h.contractor_id=s.contractor_id
            and h.stripe_customer_id=s.stripe_customer_id and h.stripe_subscription_id=s.stripe_subscription_id
            and h.period_start<s.current_period_end and h.period_end>s.current_period_start
       )
 );
$$;
revoke all on function public.has_contractor_pro() from public,anon;
grant execute on function public.has_contractor_pro() to authenticated;
