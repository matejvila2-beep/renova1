\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create table public.profiles(id uuid primary key,role text not null);
insert into public.profiles values
('00000000-0000-0000-0000-000000000001','client'),
('00000000-0000-0000-0000-000000000002','client'),
('00000000-0000-0000-0000-000000000003','contractor'),
('00000000-0000-0000-0000-000000000004','client');
\ir ../../supabase/migrations/20261226014500_client_calculator_entitlement.sql
\ir ../../supabase/migrations/20261226024000_client_calculator_test_checkout.sql
do $$
declare u constant uuid:='00000000-0000-0000-0000-000000000001';
begin
 if public.reserve_client_calculator_test_order(u,'price_test',990)->>'status'<>'unavailable' then raise exception 'unconfigured scope accepted'; end if;
 if has_function_privilege('authenticated','public.reserve_client_calculator_test_order(uuid,text,integer)','execute')
 or has_function_privilege('anon','public.apply_client_calculator_test_checkout_event(text,uuid,uuid,text,text,text,integer,text)','execute')
 or has_function_privilege('authenticated','public.lookup_client_calculator_test_order(uuid)','execute')
 or has_table_privilege('authenticated','renova_private.client_calculator_checkout_orders','select')
 then raise exception 'browser privileges'; end if;
end $$;
insert into renova_private.client_calculator_environment(livemode) values(false);
set role service_role;
do $$
declare u constant uuid:='00000000-0000-0000-0000-000000000001';
        other constant uuid:='00000000-0000-0000-0000-000000000002';
        contractor constant uuid:='00000000-0000-0000-0000-000000000003';
        o uuid; n uuid;
begin
 if public.reserve_client_calculator_test_order(contractor,'price_test',990)->>'status'<>'unavailable' then raise exception 'contractor reserved'; end if;
 o:=(public.reserve_client_calculator_test_order(u,'price_test',990)->>'id')::uuid;
 if o is null or o<>(public.reserve_client_calculator_test_order(u,'price_test',990)->>'id')::uuid then raise exception 'duplicate reservation'; end if;
 if public.reserve_client_calculator_test_order(u,'price_test',999)->>'status'<>'pending' then raise exception 'new terms replaced old order'; end if;
 if public.lookup_client_calculator_test_order(o)<>u then raise exception 'owner lookup mismatch'; end if;
 if public.apply_client_calculator_test_checkout_event('evt_baduser',o,other,'cs_test_first','pi_first','price_test',990,'paid')
 or public.apply_client_calculator_test_checkout_event('evt_badprice',o,u,'cs_test_first','pi_first','price_else',990,'paid')
 or public.apply_client_calculator_test_checkout_event('evt_badamount',o,u,'cs_test_first','pi_first','price_test',10,'paid')
 then raise exception 'wrong binding accepted'; end if;
 if not public.bind_client_calculator_test_session(o,u,'cs_test_first') or public.bind_client_calculator_test_session(o,u,'cs_test_wrong')
 then raise exception 'Checkout Session binding was not durable'; end if;
 if not public.apply_client_calculator_test_checkout_event('evt_first',o,u,'cs_test_first','pi_first','price_test',990,'paid') then raise exception 'paid rejected'; end if;
 if not public.apply_client_calculator_test_checkout_event('evt_first',o,u,'cs_test_first','pi_first','price_test',990,'paid') then raise exception 'duplicate not acknowledged'; end if;
 if public.reserve_client_calculator_test_order(u,'price_test',990)->>'status'<>'ready' then raise exception 'second purchase prompt while entitled'; end if;
 if public.apply_client_calculator_test_checkout_event('evt_badsession',o,u,'cs_test_other','pi_first','price_test',990,'held')
 or public.apply_client_calculator_test_checkout_event('evt_badpi',o,u,'cs_test_first','pi_other','price_test',990,'held')
 then raise exception 'unrelated reversal accepted'; end if;
 if not public.apply_client_calculator_test_checkout_event('evt_hold',o,u,'cs_test_first','pi_first','price_test',990,'held') then raise exception 'hold rejected'; end if;
 if not public.apply_client_calculator_test_checkout_event('evt_late',o,u,'cs_test_first','pi_first','price_test',990,'paid') then raise exception 'late event not acknowledged'; end if;
 n:=(public.reserve_client_calculator_test_order(u,'price_test',990)->>'id')::uuid;
 if n is null or n=o then raise exception 'held access was regranted / repeat purchase impossible'; end if;
 if not public.apply_client_calculator_test_checkout_event('evt_second',n,u,'cs_test_second','pi_second','price_test',990,'paid') then raise exception 'new purchase rejected'; end if;
 if not public.apply_client_calculator_test_checkout_event('evt_olddispute',o,u,'cs_test_first','pi_first','price_test',990,'held') then raise exception 'old hold not acknowledged'; end if;
 o:=(public.reserve_client_calculator_test_order(other,'price_test',990)->>'id')::uuid;
 if not public.apply_client_calculator_test_checkout_event('evt_earlyhold',o,other,'cs_test_order','pi_order','price_test',990,'held')
 or not public.apply_client_calculator_test_checkout_event('evt_paidafterhold',o,other,'cs_test_order','pi_order','price_test',990,'paid')
 then raise exception 'early hold flow not accepted'; end if;
 n:=(public.reserve_client_calculator_test_order(other,'price_test',990)->>'id')::uuid;
 if not public.apply_client_calculator_test_checkout_event('evt_expired',n,other,'cs_test_expired',null,'price_test',990,'closed')
 or public.reserve_client_calculator_test_order(other,'price_test',990)->>'id'=n::text then raise exception 'expired attempt permanently blocked'; end if;
end $$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',false);
do $$ begin
 if not public.has_client_calculator_premium(false) or public.has_client_calculator_premium(true) then raise exception 'paid access missing or cross-mode leak'; end if;
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
 if public.has_client_calculator_premium(false) then raise exception 'early hold or expiration granted access'; end if;
end $$;
reset role;
