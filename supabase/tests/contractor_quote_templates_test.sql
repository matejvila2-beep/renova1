begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(16);

insert into renova_private.billing_entitlement_environment (singleton, livemode)
values (true, false) on conflict (singleton) do update set livemode = excluded.livemode;

insert into auth.users (id, email, raw_user_meta_data)
values
 ('c0700000-0000-4000-8000-000000000001', 'template-pro@example.invalid', '{"role":"contractor","full_name":"Template Pro"}'),
 ('c0700000-0000-4000-8000-000000000002', 'template-free@example.invalid', '{"role":"contractor","full_name":"Template Free"}'),
 ('c0700000-0000-4000-8000-000000000003', 'template-expired@example.invalid', '{"role":"contractor","full_name":"Template Expired"}'),
 ('c0700000-0000-4000-8000-000000000004', 'template-client@example.invalid', '{"role":"client","full_name":"Template Client"}'),
 ('c0700000-0000-4000-8000-000000000005', 'template-second-pro@example.invalid', '{"role":"contractor","full_name":"Other Pro"}');

update public.profiles set role='contractor' where id in (
 'c0700000-0000-4000-8000-000000000001','c0700000-0000-4000-8000-000000000002','c0700000-0000-4000-8000-000000000003','c0700000-0000-4000-8000-000000000005'
);

insert into public.contractor_subscriptions
 (contractor_id, plan, billing_interval, status, stripe_subscription_id, stripe_livemode, current_period_end)
values
 ('c0700000-0000-4000-8000-000000000001','pro','month','active','sub_pg_template_1',false,now()+interval '1 day'),
 ('c0700000-0000-4000-8000-000000000003','pro','month','active','sub_pg_template_3',false,now()-interval '1 hour'),
 ('c0700000-0000-4000-8000-000000000005','pro','month','active','sub_pg_template_5',false,now()+interval '1 day');

insert into public.contractor_quote_templates (id,contractor_id,title,items)
values ('c0700000-0000-4000-8000-000000000101','c0700000-0000-4000-8000-000000000003','Existing lapsed template','[{"name":"Sample work"}]');

set local role authenticated;
select set_config('request.jwt.claim.sub','c0700000-0000-4000-8000-000000000001',true);
select lives_ok($$insert into public.contractor_quote_templates(title,items) values ('Private quote','[{"name":"Sample work"}]')$$,'active Pro can create');
select is((select count(*) from public.contractor_quote_templates),1::bigint,'active Pro sees only own templates');
select throws_ok($$insert into public.contractor_quote_templates(contractor_id,title,items) values ('c0700000-0000-4000-8000-000000000005','Forged owner','[{}]')$$,'42501',null,'owner ID cannot be supplied');

select set_config('request.jwt.claim.sub','c0700000-0000-4000-8000-000000000005',true);
select is((select count(*) from public.contractor_quote_templates),0::bigint,'another active Pro cannot read or apply someone else’s template');
select lives_ok($$insert into public.contractor_quote_templates(title,items) values ('Another private quote','[{}]')$$,'another active Pro can create their own');

select is(public.delete_contractor_quote_template('c0700000-0000-4000-8000-000000000101'),false,'other Pro cannot delete another contractor’s template');
select is(public.delete_contractor_quote_template((select id from public.contractor_quote_templates limit 1)),true,'active Pro can delete own template');

select set_config('request.jwt.claim.sub','c0700000-0000-4000-8000-000000000002',true);
select is((select count(*) from public.contractor_quote_templates),0::bigint,'free contractor cannot read');
select throws_ok($$insert into public.contractor_quote_templates(title,items) values ('Free','[{}]')$$,'42501',null,'free contractor cannot create');

select set_config('request.jwt.claim.sub','c0700000-0000-4000-8000-000000000003',true);
select is((select count(*) from public.contractor_quote_templates),0::bigint,'expired contractor cannot reuse their saved data');
select throws_ok($$insert into public.contractor_quote_templates(title,items) values ('Expired','[{}]')$$,'42501',null,'expired contractor cannot create');

select is(public.delete_contractor_quote_template('c0700000-0000-4000-8000-000000000101'),true,'lapsed owner may erase their saved data without reading it');
select is(public.delete_contractor_quote_template('c0700000-0000-4000-8000-000000000101'),false,'deleting again returns false');

select set_config('request.jwt.claim.sub','c0700000-0000-4000-8000-000000000004',true);
select throws_ok($$insert into public.contractor_quote_templates(title,items) values ('Client','[{}]')$$,'42501',null,'client cannot create');
set local role anon;
select throws_ok($$select * from public.contractor_quote_templates$$,'42501',null,'anonymous has no access');

select throws_ok($$select public.delete_contractor_quote_template('c0700000-0000-4000-8000-000000000101')$$,'42501',null,'anonymous cannot call deletion');
select * from finish();
rollback;
