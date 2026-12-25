\set ON_ERROR_STOP on
begin;
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
create table public.profiles(id uuid primary key, role text not null);
create table public.contractor_subscriptions(
 contractor_id uuid primary key, plan text, billing_interval text, status text,
 stripe_customer_id text, stripe_subscription_id text unique, current_period_start timestamptz,
 current_period_end timestamptz, cancel_at_period_end boolean, updated_at timestamptz);
create table public.stripe_webhook_events(id text primary key,event_type text,stripe_subscription_id text,processed_at timestamptz);
grant select on public.profiles to service_role;
grant select,insert,update on public.contractor_subscriptions to service_role;
grant select,insert on public.stripe_webhook_events to service_role;
\ir ../../supabase/migrations/20261226013000_renova_pro_entitlement.sql
\ir ../../supabase/migrations/20261226013100_renova_pro_webhook_lifecycle.sql
\ir ../../supabase/migrations/20261226013200_renova_pro_checkout_attempt.sql
\ir ../../supabase/migrations/20261226013300_renova_pro_risk_hold.sql
insert into public.profiles values ('00000000-0000-0000-0000-000000000001','contractor'),('00000000-0000-0000-0000-000000000002','client');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$ begin
 if public.has_contractor_pro() then raise exception 'unconfigured entitlement'; end if;
 if has_function_privilege('authenticated','public.record_renova_pro_subscription(text,text,text,uuid,text,text,timestamptz,timestamptz,boolean,boolean,timestamptz)','execute') then raise exception 'client write allowed'; end if;
 if has_function_privilege('anon','public.has_contractor_pro()','execute') then raise exception 'anon entitlement allowed'; end if;
end $$;
reset role;
insert into renova_private.billing_entitlement_environment (livemode) values (false);
set local role service_role;
do $$
declare u uuid := '00000000-0000-0000-0000-000000000001'; a uuid; b uuid; x bigint; y bigint;
begin
 select attempt_id,expires_epoch into a,x from public.reserve_renova_pro_checkout(u,false);
 select attempt_id,expires_epoch into b,y from public.reserve_renova_pro_checkout(u,false);
 if a is null or a is distinct from b or x is distinct from y or x < extract(epoch from now())+1800 then
    raise exception 'checkout retry did not reuse reservation'; end if;
 update renova_private.billing_checkout_attempt set expires_at=now()-interval '1 second' where contractor_id=u;
 select attempt_id into b from public.reserve_renova_pro_checkout(u,false);
 if b is null or a is not distinct from b then raise exception 'expired checkout did not rotate'; end if;
 if has_function_privilege('authenticated','public.reserve_renova_pro_checkout(uuid,boolean)','execute') then raise exception 'client reserve allowed'; end if;
 begin
  perform public.reserve_renova_pro_checkout(u,true);
  raise exception 'expected rejection for wrong checkout mode';
 exception when raise_exception then
  if sqlerrm <> 'Billing checkout is unavailable' then raise; end if;
 end;
end $$;
do $$
declare u uuid := '00000000-0000-0000-0000-000000000001'; base timestamptz := now();
begin
 if not public.record_renova_pro_subscription('evt_1','invoice.paid','sub_a',u,'active','cus_a',base,base+interval '30 days',false,false,base-interval '4 seconds') then raise exception 'valid payment discarded'; end if;
 begin
  perform public.reserve_renova_pro_checkout(u,false);
  raise exception 'expected rejection of already-paid checkout';
 exception when raise_exception then
  if sqlerrm <> 'A subscription or payment is already pending' then raise; end if;
 end;
 if public.record_renova_pro_subscription('evt_1','invoice.paid','sub_a',u,'active','cus_a',base,base+interval '30 days',false,false,base-interval '3 seconds') then raise exception 'replay changed entitlement'; end if;
 if public.record_renova_pro_subscription('evt_2','customer.subscription.updated','sub_a',u,'past_due','cus_a',base,base+interval '30 days',false,false,base-interval '6 seconds') then raise exception 'outdated snapshot changed entitlement'; end if;
 if public.record_renova_pro_subscription('evt_3','invoice.paid','sub_b',u,'active','cus_a',base,base+interval '30 days',false,false,base-interval '3 seconds') then raise exception 'second subscription replaced active subscription'; end if;
 begin
  perform public.record_renova_pro_subscription('evt_live','invoice.paid','sub_a',u,'active','cus_a',base,base+interval '30 days',false,true,base);
  raise exception 'expected rejection for wrong mode';
 exception when raise_exception then
  if sqlerrm <> 'Billing environment mismatch' then raise; end if;
 end;
end $$;
reset role;
set local role authenticated;
do $$ begin
 if not public.has_contractor_pro() then raise exception 'active Pro missing'; end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',true);
 if public.has_contractor_pro() then raise exception 'entitlement leaked to client'; end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
end $$;
reset role;
set local role service_role;
select public.record_renova_pro_subscription('evt_4','customer.subscription.updated','sub_a','00000000-0000-0000-0000-000000000001','active','cus_a',now()-interval '31 days',now()-interval '1 day',true,false,now()-interval '2 seconds');
reset role;
set local role authenticated;
do $$ begin if public.has_contractor_pro() then raise exception 'expired marked active'; end if; end $$;
reset role;
set local role service_role;
select public.record_renova_pro_subscription('evt_5','customer.subscription.deleted','sub_a','00000000-0000-0000-0000-000000000001','canceled','cus_a',now(),now()+interval '30 days',true,false,now()-interval '1 second');
reset role;
set local role authenticated;
do $$ begin if public.has_contractor_pro() then raise exception 'canceled marked active'; end if; end $$;
reset role;
insert into public.profiles values ('00000000-0000-0000-0000-000000000003','contractor');
set local role service_role;
do $$
declare u uuid := '00000000-0000-0000-0000-000000000003'; base timestamptz:=now();
begin
 if not public.record_renova_pro_risk_hold('evt_risk',false,u,'cus_risk','sub_risk','in_risk','ch_risk',base,base+interval '30 days','full_refund') then raise exception 'missing hold before subscription snapshot'; end if;
 if public.record_renova_pro_risk_hold('evt_risk',false,u,'cus_risk','sub_risk','in_risk','ch_risk',base,base+interval '30 days','full_refund') then raise exception 'risk replay not deduped'; end if;
 perform public.record_renova_pro_subscription('evt_riskpaid','invoice.paid','sub_risk',u,'active','cus_risk',base,base+interval '30 days',false,false,base-interval '2 seconds');
 perform public.record_renova_pro_subscription('evt_risklate','customer.subscription.updated','sub_risk',u,'active','cus_risk',base,base+interval '30 days',false,false,base-interval '1 second');
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',true);
do $$ begin
  if public.has_contractor_pro() then raise exception 'late snapshot bypassed current-period payment hold'; end if;
  if has_function_privilege('authenticated','public.record_renova_pro_risk_hold(text,boolean,uuid,text,text,text,text,timestamptz,timestamptz,text)','execute') then raise exception 'client got hold writer permission'; end if;
end $$;
reset role;
set local role service_role;
select public.record_renova_pro_subscription('evt_riskrenew','invoice.paid','sub_risk','00000000-0000-0000-0000-000000000003','active','cus_risk',now()+interval '30 days',now()+interval '60 days',false,false,now());
reset role;
set local role authenticated;
do $$ begin
  if not public.has_contractor_pro() then raise exception 'old risk hold clobbered next paid period'; end if;
end $$;
rollback;
