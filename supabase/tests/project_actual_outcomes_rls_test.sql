begin;

select plan(12);

select has_table('public','project_actual_outcomes','actual project outcome table exists');
select has_view('public','project_actual_outcome_rollups','anonymized actual outcome rollup exists');
select ok(
  (select relrowsecurity from pg_class where oid='public.project_actual_outcomes'::regclass),
  'actual outcome records have RLS enabled'
);
select ok(
  not has_table_privilege('anon','public.project_actual_outcomes','SELECT')
  and not has_table_privilege('anon','public.project_actual_outcomes','INSERT'),
  'anonymous visitors cannot read or submit actual project outcomes'
);
select ok(
  has_table_privilege('authenticated','public.project_actual_outcomes','SELECT')
  and has_column_privilege('authenticated','public.project_actual_outcomes','project_id','INSERT')
  and has_column_privilege('authenticated','public.project_actual_outcomes','final_total_eur','INSERT')
  and not has_column_privilege('authenticated','public.project_actual_outcomes','client_id','INSERT')
  and not has_column_privilege('authenticated','public.project_actual_outcomes','contractor_id','INSERT')
  and not has_column_privilege('authenticated','public.project_actual_outcomes','city','INSERT')
  and not has_table_privilege('authenticated','public.project_actual_outcomes','UPDATE')
  and not has_table_privilege('authenticated','public.project_actual_outcomes','DELETE'),
  'clients can submit only outcome inputs and cannot alter identity snapshots'
);
select ok(
  has_table_privilege('service_role','public.project_actual_outcomes','SELECT,INSERT,UPDATE,DELETE'),
  'service role can manage actual outcomes'
);
select ok(
  not has_table_privilege('anon','public.project_actual_outcome_rollups','SELECT')
  and not has_table_privilege('authenticated','public.project_actual_outcome_rollups','SELECT')
  and has_table_privilege('service_role','public.project_actual_outcome_rollups','SELECT'),
  'only the server can read anonymized rollup view'
);
select ok(
  pg_get_viewdef('public.project_actual_outcome_rollups'::regclass,true) ilike '%having count(distinct project_id) >= 5%',
  'public outcome cohorts require at least five distinct projects'
);
select ok(
  exists(select 1 from pg_constraint where conrelid='public.project_actual_outcomes'::regclass and conname='project_actual_outcomes_date_order'),
  'actual end date cannot precede actual start date'
);
select ok(
  exists(select 1 from pg_constraint where conrelid='public.project_actual_outcomes'::regclass and conname='project_actual_outcomes_consent_pair'),
  'benchmark inclusion requires recorded explicit consent'
);
select ok(
  exists(select 1 from pg_trigger where tgrelid='public.project_actual_outcomes'::regclass and tgname='capture_project_actual_outcome_context' and not tgisinternal),
  'database trigger snapshots the completed project and accepted quote context'
);
select ok(
  pg_get_functiondef('private.capture_project_actual_outcome_context()'::regprocedure) ilike '%status <> ''completed''%'
  and pg_get_functiondef('private.capture_project_actual_outcome_context()'::regprocedure) ilike '%status = ''accepted''%',
  'database trigger enforces completed project and accepted quote'
);

select * from finish();
rollback;
