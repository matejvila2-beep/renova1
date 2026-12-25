begin;

select plan(12);

select has_table('public','project_change_orders','change order table exists');
select ok(
  (select relrowsecurity from pg_class where oid='public.project_change_orders'::regclass),
  'change order records have RLS enabled'
);
select ok(
  not has_table_privilege('anon','public.project_change_orders','SELECT')
  and not has_table_privilege('anon','public.project_change_orders','INSERT'),
  'anonymous users cannot read or create change orders'
);
select ok(
  has_table_privilege('authenticated','public.project_change_orders','SELECT')
  and not has_table_privilege('authenticated','public.project_change_orders','INSERT')
  and not has_table_privilege('authenticated','public.project_change_orders','UPDATE')
  and not has_table_privilege('authenticated','public.project_change_orders','DELETE'),
  'authenticated users have read-only table access; mutations go through RPCs'
);
select ok(
  has_function_privilege('authenticated','public.submit_project_change_order(uuid,text,text,jsonb,integer)','EXECUTE')
  and not has_function_privilege('anon','public.submit_project_change_order(uuid,text,text,jsonb,integer)','EXECUTE'),
  'only authenticated users can call change-order submission'
);
select ok(
  has_function_privilege('authenticated','public.decide_project_change_order(uuid,text,text)','EXECUTE')
  and not has_function_privilege('anon','public.decide_project_change_order(uuid,text,text)','EXECUTE'),
  'only authenticated users can call change-order decision'
);
select ok(
  exists(select 1 from pg_constraint where conrelid='public.project_change_orders'::regclass and conname='project_change_orders_decision_consistency'),
  'pending and decided records have consistent decision timestamps'
);
select ok(
  exists(select 1 from pg_constraint where conrelid='public.project_change_orders'::regclass and conname='project_change_orders_items_check'),
  'change order must contain a JSON array of line items'
);
select ok(
  pg_get_functiondef('public.submit_project_change_order(uuid,text,text,jsonb,integer)'::regprocedure) ilike '%status = ''accepted''%'
  and pg_get_functiondef('public.submit_project_change_order(uuid,text,text,jsonb,integer)'::regprocedure) ilike '%current_profile_role%',
  'only the selected contractor with an accepted quote can submit'
);
select ok(
  pg_get_functiondef('public.decide_project_change_order(uuid,text,text)'::regprocedure) ilike '%client_id <> auth.uid()%'
  and pg_get_functiondef('public.decide_project_change_order(uuid,text,text)'::regprocedure) ilike '%status <> ''pending''%',
  'only project client can decide a pending change order'
);
select ok(
  pg_get_functiondef('public.submit_project_change_order(uuid,text,text,jsonb,integer)'::regprocedure) ilike '%total_delta_eur%'
  and pg_get_functiondef('public.decide_project_change_order(uuid,text,text)'::regprocedure) ilike '%decided_at = now()%',
  'total is computed server-side and client decision is timestamped'
);
select ok(
  (select count(*)=3 from pg_constraint where conrelid='public.project_change_orders'::regclass and conname in ('project_change_orders_title_check','project_change_orders_reason_check','project_change_orders_total_delta_eur_check')),
  'title, reason and positive total constraints exist'
);

select * from finish();
rollback;
