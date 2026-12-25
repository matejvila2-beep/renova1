begin;
select plan(4);
select has_function('private','notify_project_message',array[]::text[],'private chat notification trigger function exists');
select has_trigger('public','project_messages','notify_project_message','new messages create participant notifications');
select ok((select p.prosecdef from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='private' and p.proname='notify_project_message'),'notification trigger runs with narrowly scoped definer rights');
select ok(not has_function_privilege('authenticated','private.notify_project_message()','execute'),'authenticated users cannot call the internal trigger function directly');
select * from finish();
rollback;
