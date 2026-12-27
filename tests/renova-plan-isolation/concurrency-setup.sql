-- Test in a disposable database only.
insert into auth.users(id,email,raw_user_meta_data)
values ('00000000-0000-4000-8000-000000000033','quota-race-client@example.invalid','{"role":"client"}'),
       ('00000000-0000-4000-8000-000000000044','quota-race-contractor@example.invalid','{"role":"contractor"}');
insert into public.projects(id,client_id,title,property_type,city,area_m2,status)
select md5('quota-race-'||i)::uuid,'00000000-0000-4000-8000-000000000033','Test '||i,'Kupaonica','Osijek',5,'open' from generate_series(1,4) i;
select renova_private.enable_quote_quota();
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000044',false);
insert into public.quotes(project_id,contractor_id,total_eur)
select md5('quota-race-'||i)::uuid,auth.uid(),10 from generate_series(1,2) i;
