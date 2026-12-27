begin;
insert into auth.users(id,email,raw_user_meta_data) values
 ('00000000-0000-4000-8000-000000000011','free-client@example.invalid','{"role":"client"}'),
 ('00000000-0000-4000-8000-000000000012','premium-client@example.invalid','{"role":"client"}'),
 ('00000000-0000-4000-8000-000000000021','free-contractor@example.invalid','{"role":"contractor"}'),
 ('00000000-0000-4000-8000-000000000022','pro-contractor@example.invalid','{"role":"contractor"}');
insert into renova_private.client_premium_preview_grants(client_id,expires_at) values
 ('00000000-0000-4000-8000-000000000012',now()+interval '1 month'),
 ('00000000-0000-4000-8000-000000000021',now()+interval '1 month');
insert into public.contractor_subscriptions(contractor_id,plan,billing_interval,status,stripe_customer_id,stripe_subscription_id,current_period_start,current_period_end)
values ('00000000-0000-4000-8000-000000000022','pro','month','active','cus_test_exact','sub_test_exact',now()-interval '1 day',now()+interval '1 month'),
 ('00000000-0000-4000-8000-000000000012','pro','month','active','cus_wrong_role','sub_wrong_role',now()-interval '1 day',now()+interval '1 month')
on conflict (contractor_id) do update set plan=excluded.plan,billing_interval=excluded.billing_interval,status=excluded.status,stripe_customer_id=excluded.stripe_customer_id,stripe_subscription_id=excluded.stripe_subscription_id,current_period_start=excluded.current_period_start,current_period_end=excluded.current_period_end;
insert into public.projects(id,client_id,title,property_type,city,area_m2,status)
select md5('bill-fixture-'||i)::uuid,'00000000-0000-4000-8000-000000000012',
 'Izmišljeni upit '||i,'Kupaonica','Osijek',5,'open' from generate_series(1,32) i;
select renova_private.enable_quote_quota(),renova_private.enable_project_limit_preview();
insert into renova_private.quote_monthly_usage(contractor_id,month_start,used)
 values ('00000000-0000-4000-8000-000000000021',
   (date_trunc('month', now() at time zone 'Europe/Zagreb') - interval '1 month')::date, 3);
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000021',true);
do $$
declare q record;
begin
 if public.has_contractor_pro() or public.has_client_premium_preview() then raise exception 'contractor inherited cross-role grant'; end if;
 insert into public.quotes(project_id,contractor_id,total_eur)
 select md5('bill-fixture-'||i)::uuid,auth.uid(),10 from generate_series(1,3) i;
 begin
  insert into public.quotes(project_id,contractor_id,total_eur) values(md5('bill-fixture-4')::uuid,auth.uid(),10);
  raise exception 'Free contractor got a fourth quote';
 exception when raise_exception then
  if sqlerrm<>'RENOVA_QUOTE_MONTHLY_LIMIT' then raise; end if;
 end;
 select * into q from public.my_quote_quota();
 if q.used is distinct from 3 or q.monthly_limit is distinct from 3 or q.enabled is distinct from true or q.resets_at is distinct from
  make_timestamptz(extract(year from ((now() at time zone 'Europe/Zagreb')::date + (32 - extract(day from now() at time zone 'Europe/Zagreb')::int)))::int,
   extract(month from ((now() at time zone 'Europe/Zagreb')::date + (32 - extract(day from now() at time zone 'Europe/Zagreb')::int)))::int,1,0,0,0,'Europe/Zagreb') then raise exception 'Free quota invalid'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000022',true);
do $$
declare q record;
begin
 if not public.has_contractor_pro() or public.has_client_premium_preview() then raise exception 'Pro rights crossed'; end if;
 insert into public.quotes(project_id,contractor_id,total_eur)
 select md5('bill-fixture-'||i)::uuid,auth.uid(),10 from generate_series(1,30) i;
 begin
  insert into public.quotes(project_id,contractor_id,total_eur) values(md5('bill-fixture-31')::uuid,auth.uid(),10);
  raise exception 'Pro got a thirty-first quote';
 exception when raise_exception then
  if sqlerrm<>'RENOVA_QUOTE_MONTHLY_LIMIT' then raise; end if;
 end;
 select * into q from public.my_quote_quota();
 if q.used is distinct from 30 or q.monthly_limit is distinct from 30 then raise exception 'Pro quota invalid'; end if;
end $$;
reset role;
update public.contractor_subscriptions set status='canceled' where contractor_id='00000000-0000-4000-8000-000000000022';
set local role authenticated;
do $$
declare q record;
begin
 if public.has_contractor_pro() then raise exception 'canceled subscription retained Pro'; end if;
 select * into q from public.my_quote_quota();
 if q.used is distinct from 30 or q.monthly_limit is distinct from 3 then raise exception 'downgrade erased usage'; end if;
 if (select count(*) from public.quotes where contractor_id=auth.uid())<>30 then raise exception 'downgrade hid old quotes'; end if;
end $$;

reset role;
update public.contractor_subscriptions
 set status='active', stripe_subscription_id='sub_test_renewal', current_period_start=now(), current_period_end=now()+interval '1 month'
 where contractor_id='00000000-0000-4000-8000-000000000022';
set local role authenticated;
do $$
declare q record;
begin
 if not public.has_contractor_pro() then raise exception 'current Pro renewal did not restore access'; end if;
 select * into q from public.my_quote_quota();
 if q.used is distinct from 30 or q.monthly_limit is distinct from 30 then raise exception 'renewal reset monthly usage'; end if;
 begin
  insert into public.quotes(project_id,contractor_id,total_eur) values(md5('bill-fixture-31')::uuid,auth.uid(),10);
  raise exception 'renewal granted a 31st offer within same calendar month';
 exception when raise_exception then
  if sqlerrm<>'RENOVA_QUOTE_MONTHLY_LIMIT' then raise; end if;
 end;
end $$;
reset role;
update public.contractor_subscriptions set stripe_livemode=true where contractor_id='00000000-0000-4000-8000-000000000022';
set local role authenticated;
do $$
begin
 if public.has_contractor_pro() then raise exception 'live-mode fixture granted sandbox Pro'; end if;
end $$;
reset role;
update public.contractor_subscriptions set stripe_livemode=false,current_period_start=now()-interval '1 month',current_period_end=now()-interval '1 second'
 where contractor_id='00000000-0000-4000-8000-000000000022';
set local role authenticated;
do $$
begin
 if public.has_contractor_pro() then raise exception 'expired active period granted Pro'; end if;
 if (select count(*) from public.quotes where contractor_id=auth.uid())<>30 then raise exception 'expired Pro hid old quotes'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
do $$
begin
 if public.has_client_premium_preview() or public.has_contractor_pro() or exists(select 1 from public.my_quote_quota()) then raise exception 'client rights leaked'; end if;
 insert into public.projects(client_id,title,property_type,city,area_m2,status) values
 (auth.uid(),'Privatni plan','Kupaonica','Osijek',5,'draft'),(auth.uid(),'Prvi upit','Kupaonica','Osijek',5,'open');
 begin
  insert into public.projects(client_id,title,property_type,city,area_m2,status) values(auth.uid(),'Drugi upit','Kupaonica','Osijek',5,'open');
  raise exception 'Free client got second published inquiry';
 exception when raise_exception then
  if sqlerrm<>'RENOVA_ACTIVE_INQUIRY_LIMIT' then raise; end if;
 end;
 if not exists(select 1 from public.projects where client_id=auth.uid() and status='draft') then raise exception 'Free client lost private draft'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000012',true);
do $$
begin
 if not public.has_client_premium_preview() or public.has_contractor_pro() or exists(select 1 from public.my_quote_quota()) then raise exception 'Premium rights crossed'; end if;
 insert into public.projects(client_id,title,property_type,city,area_m2,status) values
 (auth.uid(),'Premium upit','Kupaonica','Osijek',5,'open');
end $$;
reset role;
update renova_private.client_premium_preview_grants set expires_at=now()-interval '1 second' where client_id='00000000-0000-4000-8000-000000000012';
set local role authenticated;
do $$
begin
 if public.has_client_premium_preview() then raise exception 'expired Premium still active'; end if;
 if (select count(*) from public.projects where client_id=auth.uid())<>33 then raise exception 'Premium downgrade hid projects'; end if;
end $$;
rollback;
