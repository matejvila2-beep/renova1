begin;

select plan(12);

select has_table('public','market_external_quote_contributions','consented external offer contribution table exists');
select has_table('public','market_external_quote_contribution_lines','external offer line item table exists');
select has_view('public','market_external_quote_rollups','approved external offer aggregate view exists');

select ok(
  (select relrowsecurity from pg_class where oid='public.market_external_quote_contributions'::regclass),
  'external offer contribution headers have RLS enabled'
);
select ok(
  (select relrowsecurity from pg_class where oid='public.market_external_quote_contribution_lines'::regclass),
  'external offer contribution lines have RLS enabled'
);
select ok(
  not has_table_privilege('anon','public.market_external_quote_contributions','SELECT')
  and not has_table_privilege('anon','public.market_external_quote_contribution_lines','SELECT'),
  'anonymous visitors cannot read pending contribution records'
);
select ok(
  has_table_privilege('authenticated','public.market_external_quote_contributions','SELECT,UPDATE')
  and not has_table_privilege('authenticated','public.market_external_quote_contributions','INSERT,DELETE')
  and has_table_privilege('authenticated','public.market_external_quote_contribution_lines','SELECT')
  and not has_table_privilege('authenticated','public.market_external_quote_contribution_lines','INSERT,UPDATE,DELETE'),
  'authenticated clients have only admin-policy-gated review access'
);
select ok(
  has_table_privilege('service_role','public.market_external_quote_contributions','SELECT,INSERT,UPDATE,DELETE')
  and has_table_privilege('service_role','public.market_external_quote_contribution_lines','SELECT,INSERT,UPDATE,DELETE'),
  'server service role can store and process consented contributions'
);
select ok(
  not has_table_privilege('anon','public.market_external_quote_rollups','SELECT')
  and not has_table_privilege('authenticated','public.market_external_quote_rollups','SELECT')
  and has_table_privilege('service_role','public.market_external_quote_rollups','SELECT'),
  'only the server can read the external offer aggregate view'
);
select ok(
  exists (
    select 1 from pg_constraint
    where conrelid='public.market_external_quote_contributions'::regclass
      and contype='u'
      and pg_get_constraintdef(oid) like '%quote_id%'
  ),
  'each external quote can be contributed only once'
);
select ok(
  exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='market_external_quote_contributions'
      and column_name='consent_version'
  ),
  'the exact consent wording version is recorded'
);
select ok(
  pg_get_viewdef('public.market_external_quote_rollups'::regclass,true) ilike '%having count(*) >= 5%',
  'external offer prices are hidden until at least five distinct offers exist'
);

select * from finish();
rollback;
