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
 ('00000000-0000-0000-0000-000000000001','client'), ('00000000-0000-0000-0000-000000000002','client'),
 ('00000000-0000-0000-0000-000000000003','contractor'), ('00000000-0000-0000-0000-000000000004','client'),
 ('00000000-0000-0000-0000-000000000005','client'), ('00000000-0000-0000-0000-000000000006','client');
\ir ../../supabase/migrations/20261226030000_inspiration_plan_test_entitlements.sql
-- External entitlements with corresponding IDs are deliberately present but not consulted.
create table renova_private.calculator_and_contractor_pro_only(user_id uuid,fixture text);
insert into renova_private.calculator_and_contractor_pro_only values
 ('00000000-0000-0000-0000-000000000002','calculator'),
 ('00000000-0000-0000-0000-000000000003','contractor_pro');
insert into renova_private.inspiration_plan_test_entitlements(user_id,status,valid_from,valid_until,verified_at) values
 ('00000000-0000-0000-0000-000000000001','active',now()-interval '1 hour',now()+interval '1 hour',now()),
 ('00000000-0000-0000-0000-000000000003','active',now()-interval '1 hour',now()+interval '1 hour',now()),
 ('00000000-0000-0000-0000-000000000004','held',now()-interval '1 hour',now()+interval '1 hour',now()),
 ('00000000-0000-0000-0000-000000000005','active',now()-interval '2 hours',now()-interval '1 hour',now()),
 ('00000000-0000-0000-0000-000000000006','active',now()-interval '1 hour',now()+interval '1 hour',now()+interval '1 second');
do $$
begin
 if has_schema_privilege('authenticated','renova_private','usage') or
 exists(select 1 from pg_class where oid='renova_private.inspiration_plan_test_entitlements'::regclass and not relrowsecurity) or
 has_function_privilege('anon','public.has_inspiration_plan_premium(boolean)','execute') or
 has_table_privilege('service_role','renova_private.inspiration_plan_test_entitlements','insert')
 then raise exception 'private scope exposed'; end if;
 begin
  insert into renova_private.inspiration_plan_test_environment(livemode) values(true);
  raise exception 'live config accepted';
 exception when check_violation then null; end;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$ begin if public.has_inspiration_plan_premium(false) then raise exception 'unset sandbox opens gate'; end if; end $$;
reset role;
insert into renova_private.inspiration_plan_test_environment default values;
set local role authenticated;
do $$
declare i integer;
begin
 if not public.has_inspiration_plan_premium(false) or public.has_inspiration_plan_premium(true) or public.has_inspiration_plan_premium(null)
 then raise exception 'mode incorrectly scoped'; end if;
 for i in 2..6 loop
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-00000000000'||i,true);
  if public.has_inspiration_plan_premium(false) then raise exception 'unauthorized inspiration access for fixture %',i;end if;
 end loop;
end $$;
reset role;
update renova_private.inspiration_plan_test_entitlements set status='revoked' where user_id='00000000-0000-0000-0000-000000000001';
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001',true);
do $$ begin if public.has_inspiration_plan_premium(false) then raise exception 'revocation failed'; end if; end $$;
rollback;
