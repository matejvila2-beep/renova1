-- Apply only after disabling legacy webhook writes and before enabling the verified gateway.
alter table public.contractor_subscriptions add column if not exists renova_observed_at timestamptz;
create or replace function public.record_renova_pro_subscription(
  p_event_id text, p_event_type text, p_subscription_id text, p_contractor_id uuid,
  p_status text, p_customer_id text, p_period_start timestamptz, p_period_end timestamptz,
  p_cancel_at_period_end boolean, p_livemode boolean, p_observed_at timestamptz
) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from renova_private.billing_entitlement_environment e
     where e.singleton and e.livemode = p_livemode) then raise exception 'Billing environment mismatch'; end if;
  if p_event_id is null or p_event_id !~ '^evt_[[:alnum:]]+$'
     or p_event_type is null or p_event_type = ''
     or p_subscription_id is null or p_subscription_id !~ '^sub_[[:alnum:]]+$'
     or p_customer_id is null or p_customer_id !~ '^cus_[[:alnum:]]+$'
     or p_status is null or p_status not in ('active','trialing','past_due','incomplete','unpaid','canceled')
     or p_observed_at is null or p_observed_at > statement_timestamp() + interval '30 seconds'
     or (p_status = 'active' and (p_period_start is null or p_period_end is null or p_period_end <= p_period_start))
     or not exists (select 1 from public.profiles p where p.id = p_contractor_id and p.role = 'contractor')
  then raise exception 'Invalid verified RENOVA subscription snapshot'; end if;
  insert into public.stripe_webhook_events(id,event_type,stripe_subscription_id,processed_at)
    values (p_event_id,p_event_type,p_subscription_id,now()) on conflict (id) do nothing;
  if not found then return false; end if;
  insert into public.contractor_subscriptions as s
    (contractor_id,plan,billing_interval,status,stripe_customer_id,stripe_subscription_id,
     current_period_start,current_period_end,cancel_at_period_end,stripe_livemode,renova_observed_at,updated_at)
  values (p_contractor_id,'pro','month',p_status,p_customer_id,p_subscription_id,
     p_period_start,p_period_end,coalesce(p_cancel_at_period_end,false),p_livemode,p_observed_at,now())
  on conflict (contractor_id) do update set
    plan=excluded.plan,billing_interval=excluded.billing_interval,status=excluded.status,
    stripe_customer_id=excluded.stripe_customer_id,stripe_subscription_id=excluded.stripe_subscription_id,
    current_period_start=excluded.current_period_start,current_period_end=excluded.current_period_end,
    cancel_at_period_end=excluded.cancel_at_period_end,stripe_livemode=excluded.stripe_livemode,
    renova_observed_at=excluded.renova_observed_at,updated_at=now()
  where (s.stripe_livemode is null or s.stripe_livemode = excluded.stripe_livemode)
    and (s.stripe_customer_id is null or s.stripe_customer_id = excluded.stripe_customer_id)
    and (s.renova_observed_at is null or s.renova_observed_at < excluded.renova_observed_at)
    and (s.stripe_subscription_id is null or s.stripe_subscription_id = excluded.stripe_subscription_id
      or (s.status in ('canceled','unpaid') and excluded.status = 'active'));
  return found;
end;
$$;
grant usage on schema renova_private to service_role;
grant select on renova_private.billing_entitlement_environment to service_role;
revoke execute on function public.record_renova_pro_subscription(text,text,text,uuid,text,text,timestamptz,timestamptz,boolean,boolean,timestamptz) from public, anon, authenticated;
grant execute on function public.record_renova_pro_subscription(text,text,text,uuid,text,text,timestamptz,timestamptz,boolean,boolean,timestamptz) to service_role;
