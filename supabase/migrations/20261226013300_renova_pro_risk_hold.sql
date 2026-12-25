-- Holds are append-only for the service and never write subscription state or manual quotes.
create table if not exists renova_private.billing_pro_risk_holds (
  stripe_event_id text not null,
  livemode boolean not null,
  contractor_id uuid not null,
  stripe_customer_id text not null,
  stripe_subscription_id text not null,
  stripe_invoice_id text not null,
  stripe_charge_id text not null,
  period_start timestamptz not null,
  period_end timestamptz not null check (period_end > period_start),
  reason text not null check (reason in ('full_refund','chargeback')),
  recorded_at timestamptz not null default now(),
  primary key (livemode,stripe_event_id)
);
create index if not exists billing_pro_risk_holds_entitlement_idx
  on renova_private.billing_pro_risk_holds (livemode,contractor_id,stripe_customer_id,stripe_subscription_id,period_start,period_end);
revoke all on renova_private.billing_pro_risk_holds from public, anon, authenticated;
grant select,insert on renova_private.billing_pro_risk_holds to service_role;
create or replace function public.record_renova_pro_risk_hold(
  p_event_id text,p_livemode boolean,p_contractor_id uuid,p_customer_id text,
  p_subscription_id text,p_invoice_id text,p_charge_id text,p_period_start timestamptz,p_period_end timestamptz,p_reason text
) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from renova_private.billing_entitlement_environment e where e.singleton and e.livemode=p_livemode)
     or not exists (select 1 from public.profiles p where p.id=p_contractor_id and p.role='contractor')
  then raise exception 'Risk environment or role mismatch'; end if;
  if p_event_id is null or p_event_id !~ '^evt_[[:alnum:]]+$'
     or p_customer_id is null or p_customer_id !~ '^cus_[[:alnum:]]+$'
     or p_subscription_id is null or p_subscription_id !~ '^sub_[[:alnum:]]+$'
     or p_invoice_id is null or p_invoice_id !~ '^in_[[:alnum:]]+$'
     or p_charge_id is null or p_charge_id !~ '^ch_[[:alnum:]]+$'
     or p_period_start is null or p_period_end is null or p_period_end<=p_period_start or p_period_end<=now()
  then raise exception 'Invalid Pro risk identity'; end if;
  insert into renova_private.billing_pro_risk_holds
    (stripe_event_id,livemode,contractor_id,stripe_customer_id,stripe_subscription_id,stripe_invoice_id,stripe_charge_id,period_start,period_end,reason)
  values (p_event_id,p_livemode,p_contractor_id,p_customer_id,p_subscription_id,p_invoice_id,p_charge_id,p_period_start,p_period_end,p_reason)
  on conflict (livemode,stripe_event_id) do nothing;
  return found;
end;
$$;
revoke execute on function public.record_renova_pro_risk_hold(text,boolean,uuid,text,text,text,text,timestamptz,timestamptz,text) from public,anon,authenticated;
grant execute on function public.record_renova_pro_risk_hold(text,boolean,uuid,text,text,text,text,timestamptz,timestamptz,text) to service_role;

create or replace function public.has_contractor_pro()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
      from public.contractor_subscriptions s
      join public.profiles p on p.id=s.contractor_id
      join renova_private.billing_entitlement_environment e on e.singleton and e.livemode=s.stripe_livemode
     where s.contractor_id=(select auth.uid())
       and p.role='contractor' and s.plan='pro'
       and s.status='active' and s.current_period_end>now()
       and s.stripe_subscription_id is not null
       and not exists (
         select 1 from renova_private.billing_pro_risk_holds h
          where h.livemode=s.stripe_livemode and h.contractor_id=s.contractor_id
            and h.stripe_customer_id=s.stripe_customer_id and h.stripe_subscription_id=s.stripe_subscription_id
            and h.period_start=s.current_period_start and h.period_end=s.current_period_end
       )
  );
$$;
revoke execute on function public.has_contractor_pro() from public,anon;
grant execute on function public.has_contractor_pro() to authenticated;
