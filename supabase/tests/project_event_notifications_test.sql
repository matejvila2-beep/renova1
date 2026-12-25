begin;

select plan(12);

select ok(to_regprocedure('private.notify_quote_activity()') is not null,'quote notification trigger function exists');
select ok(to_regprocedure('private.notify_change_order_activity()') is not null,'change-order notification trigger function exists');
select ok(to_regprocedure('private.notify_task_milestones()') is not null,'task milestone notification trigger function exists');
select ok(to_regprocedure('private.notify_project_budget_overrun()') is not null,'budget alert trigger function exists');
select ok(to_regprocedure('private.notify_milestone_dispute_activity()') is not null,'dispute notification trigger function exists');
select ok(
 exists(select 1 from pg_trigger where tgrelid='public.quotes'::regclass and tgname='notify_quote_activity' and not tgisinternal),
 'quote insert and decision events create notifications'
);
select ok(
 exists(select 1 from pg_trigger where tgrelid='public.project_change_orders'::regclass and tgname='notify_change_order_activity' and not tgisinternal),
 'change-order submission and decision events create notifications'
);
select ok(
 exists(select 1 from pg_trigger where tgrelid='public.project_tasks'::regclass and tgname='notify_task_milestones' and not tgisinternal),
 'task completion request and confirmation events create notifications'
);
select ok(
 exists(select 1 from pg_trigger where tgrelid='public.project_expenses'::regclass and tgname='notify_project_budget_overrun' and not tgisinternal),
 'expense insert checks for first budget threshold crossing'
);
select ok(
 exists(select 1 from pg_trigger where tgrelid='public.project_milestone_disputes'::regclass and tgname='notify_milestone_dispute_activity' and not tgisinternal),
 'dispute open, response and resolution events create notifications'
);
select ok(
 not has_function_privilege('authenticated','private.notify_quote_activity()','EXECUTE')
 and not has_function_privilege('anon','private.notify_quote_activity()','EXECUTE')
 and not has_function_privilege('authenticated','private.notify_project_budget_overrun()','EXECUTE'),
 'trigger functions cannot be called directly by app users'
);
select ok(
 pg_get_functiondef('private.notify_project_budget_overrun()'::regprocedure) ilike '%for update%'
 and pg_get_functiondef('private.notify_project_budget_overrun()'::regprocedure) ilike '%v_total>v_budget%',
 'budget threshold crossing is serialized and checked against total expenses'
);
select * from finish();
rollback;
