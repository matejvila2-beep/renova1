begin;

select plan(8);

select has_table('public', 'renovation_duration_guides', 'renovation duration guide table exists');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.renovation_duration_guides'::regclass),
  'duration guides have RLS enabled'
);
select ok(
  has_table_privilege('anon', 'public.renovation_duration_guides', 'SELECT')
  and not has_table_privilege('anon', 'public.renovation_duration_guides', 'INSERT,UPDATE,DELETE'),
  'anonymous visitors can read but cannot change duration guides'
);
select ok(
  has_table_privilege('authenticated', 'public.renovation_duration_guides', 'SELECT')
  and not has_table_privilege('authenticated', 'public.renovation_duration_guides', 'INSERT,UPDATE,DELETE'),
  'signed-in users can read but cannot change duration guides'
);
select ok(
  has_table_privilege('service_role', 'public.renovation_duration_guides', 'SELECT,INSERT,UPDATE,DELETE'),
  'server service role can manage duration guides'
);
select ok(
  (select count(*) >= 10 from public.renovation_duration_guides where region = 'Hrvatska' and is_active),
  'national planning guides are seeded for core renovation categories'
);
select ok(
  (select bool_and(source_type = 'planning_assumption' and confidence = 'low' and sample_count = 0)
   from public.renovation_duration_guides where region = 'Hrvatska' and is_active),
  'initial duration guides are explicitly marked as low-confidence assumptions, not measured samples'
);
select ok(
  (select bool_and(units_per_workday_min > 0 and units_per_workday_max >= units_per_workday_min
      and setup_days_min >= 0 and setup_days_max >= setup_days_min
      and waiting_days_min >= 0 and waiting_days_max >= waiting_days_min)
   from public.renovation_duration_guides),
  'duration productivity and wait ranges are internally valid'
);

select * from finish();
rollback;
