-- Disposable fixture only, always roll back. Neither live data nor service tokens.
begin;
insert into auth.users(id,email,raw_user_meta_data)
select md5('qa'||i)::uuid, 'synthetic-'||i||'@renova.invalid',
 jsonb_build_object('role',case when i in (2,3,4) then 'contractor' else 'client' end)
from generate_series(1,6) i;
update public.profiles set role='admin' where id=md5('qa6')::uuid;
insert into public.projects(id,client_id,title,property_type,city,area_m2,status)
values(md5('qa-project')::uuid,md5('qa1')::uuid,'Test','Kupaonica','Osijek',5.5,'open');
insert into public.project_members(project_id,user_id,member_role)
select md5('qa-project')::uuid,md5('qa'||i)::uuid,'contractor' from generate_series(2,6) i where i<>4;
insert into public.project_messages(project_id,sender_id,body)
values(md5('qa-project')::uuid,md5('qa1')::uuid,'Unknown audience');

set local role authenticated;
do $$
declare
 pid uuid:=md5('qa-project')::uuid;
 owner_id uuid:=md5('qa1')::uuid;
 worker_a uuid:=md5('qa2')::uuid;
 worker_b uuid:=md5('qa3')::uuid;
 actor uuid;
begin
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 insert into public.project_messages(project_id,sender_id,recipient_id,body)
 values(pid,owner_id,worker_a,'A'),(pid,owner_id,worker_b,'B');
 if (select count(*) from public.project_messages where project_id=pid)<>2 then raise exception 'Ambiguous history exposed'; end if;
 for i in 2..6 loop
  actor:=md5('qa'||i)::uuid;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  if i in (2,3) then
   if (select array_agg(body) from public.project_messages where project_id=pid)
       is distinct from array[case when i=2 then 'A' else 'B' end] then raise exception 'Wrong conversation'; end if;
   insert into public.project_messages(project_id,sender_id,recipient_id,body) values(pid,actor,owner_id,'Reply');
  elsif exists(select 1 from public.project_messages where project_id=pid) then raise exception 'Third party read'; end if;
  begin
   insert into public.project_messages(project_id,sender_id,recipient_id,body)
   values(pid,actor,case when i=2 then worker_b when i=3 then worker_a else owner_id end,'Forbidden');
   raise exception 'Third party write';
  exception when insufficient_privilege then null; end;
  begin
   insert into public.project_messages(project_id,sender_id,recipient_id,body) values(pid,owner_id,worker_a,'Forgery');
   raise exception 'Forged sender';
  exception when insufficient_privilege then null; end;
 end loop;
 perform set_config('request.jwt.claim.sub',owner_id::text,true);
 begin
  insert into public.project_messages(project_id,sender_id,body) values(pid,owner_id,'No recipient');
  raise exception 'Recipient required';
 exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
 if (select count(*) from public.project_messages where project_id=md5('qa-project')::uuid)<>5 then raise exception 'Missing history'; end if;
end $$;
rollback;
