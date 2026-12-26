\set ON_ERROR_STOP on
begin;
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
('00000000-0000-0000-0000-000000000004','client'),
('00000000-0000-0000-0000-000000000005','client'),
('00000000-0000-0000-0000-000000000006','client');
\ir ../../supabase/migrations/20261226014500_client_calculator_entitlement.sql
insert into renova_private.client_calculator_entitlements(user_id,livemode,provider_payment_id,status,valid_from,valid_until)
values
('00000000-0000-0000-0000-000000000001',false,'pay_fixture1','active',now()-interval '1 day',now()+interval '1 day'),
('00000000-0000-0000-0000-000000000002',false,'pay_fixture2','active',now()-interval '3 days',now()-interval '1 day'),
('00000000-0000-0000-0000-000000000003',false,'pay_fixture3','active',now()-interval '1 day',now()+interval '1 day'),
('00000000-0000-0000-0000-000000000004',false,'pay_fixture4','held',now()-interval '1 day',now()+interval '1 day'),
('00000000-0000-0000-0000-000000000005',true,'pay_fixture5','active',now()-interval '1 day',now()+interval '1 day'),
('00000000-0000-0000-0000-000000000006',false,'pay_fixture6','active',now()+interval '1 day',now()+interval '2 days');
do $$ begin
 if has_table_privilege('authenticated','renova_private.client_calculator_entitlements','SELECT') or has_table_privilege('authenticated','renova_private.client_calculator_entitlements','INSERT') then raise exception 'browser can read/write the private ledger'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$ begin
 if public.has_client_calculator_premium(false) then raise exception 'unconfigured scope granted access'; end if;
 if has_function_privilege('anon','public.has_client_calculator_premium(boolean)','execute') then raise exception 'anonymous RPC available'; end if;
end $$;
reset role;
insert into renova_private.client_calculator_environment(livemode) values(false);
set local role authenticated;
do $$
declare i integer;
begin
 if not public.has_client_calculator_premium(false) then raise exception 'own active client is denied'; end if;
 if public.has_client_calculator_premium(true) then raise exception 'test user requests live access'; end if;
 for i in 2..7 loop
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000'||i,true);
  if public.has_client_calculator_premium(false) or public.has_client_calculator_premium(true) then raise exception 'unentitled role/mode/validity was granted'; end if;
 end loop;
 perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
end $$;
reset role;
update renova_private.client_calculator_entitlements set status='revoked' where provider_payment_id='pay_fixture1';
set local role authenticated;
do $$ begin
 if public.has_client_calculator_premium(false) then raise exception 'revoked buy still grants'; end if;
end $$;
rollback;
