-- One stable idempotency key and expiry per contractor. Do not retry with a new key while a session may remain open.
create table if not exists renova_private.billing_checkout_attempt (
  contractor_id uuid primary key references public.profiles(id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  livemode boolean not null,
  expires_at timestamptz not null
);
revoke all on renova_private.billing_checkout_attempt from public, anon, authenticated;
grant select,insert,update on renova_private.billing_checkout_attempt to service_role;
create or replace function public.reserve_renova_pro_checkout(p_contractor_id uuid,p_livemode boolean)
returns table (attempt_id uuid, expires_epoch bigint)
language plpgsql security invoker set search_path = '' as $$
begin
  if not exists (select 1 from renova_private.billing_entitlement_environment e where e.singleton and e.livemode=p_livemode)
    or not exists (select 1 from public.profiles p where p.id=p_contractor_id and p.role='contractor')
  then raise exception 'Billing checkout is unavailable'; end if;
  if exists (
    select 1 from public.contractor_subscriptions s where s.contractor_id=p_contractor_id
      and s.stripe_livemode=p_livemode and s.status in ('active','trialing','past_due','incomplete','unpaid')
  ) then raise exception 'A subscription or payment is already pending'; end if;
  return query insert into renova_private.billing_checkout_attempt as a (contractor_id,livemode,expires_at)
  values (p_contractor_id,p_livemode,date_trunc('second',statement_timestamp()) + interval '40 minutes')
  on conflict (contractor_id) do update
    set id=case when a.expires_at <= now() then excluded.id else a.id end,
        expires_at=case when a.expires_at <= now() then excluded.expires_at else a.expires_at end
  where a.livemode=excluded.livemode
  returning a.id,extract(epoch from a.expires_at)::bigint;
end; $$;
revoke execute on function public.reserve_renova_pro_checkout(uuid,boolean) from public, anon, authenticated;
grant execute on function public.reserve_renova_pro_checkout(uuid,boolean) to service_role;
