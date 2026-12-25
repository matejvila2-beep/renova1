-- Deliver notification rows to Supabase Realtime and cover project conversations/interests.
do $$
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime')
  and not exists(
   select 1 from pg_publication p
   join pg_publication_rel pr on pr.prpubid=p.oid
   join pg_class c on c.oid=pr.prrelid
   join pg_namespace n on n.oid=c.relnamespace
   where p.pubname='supabase_realtime' and n.nspname='public' and c.relname='notifications'
  )
 then
  alter publication supabase_realtime add table public.notifications;
 end if;
end;
$$;

create or replace function private.notify_project_message()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare
 recipient record;
 project_title text;
begin
 select title into project_title from public.projects where id=new.project_id;
 for recipient in
  select user_id from public.project_members
   where project_id=new.project_id and user_id<>new.sender_id
  union
  select client_id from public.projects
   where id=new.project_id and client_id<>new.sender_id
 loop
  perform private.create_renova_notification(
   recipient.user_id,new.project_id,'new_project_message',
   'Nova poruka u projektu',
   'Stigla je nova poruka u projektu "'||coalesce(project_title,'Renovacija')||'".'
  );
 end loop;
 return new;
end;
$$;

drop trigger if exists notify_project_message on public.project_messages;
create trigger notify_project_message
after insert on public.project_messages
for each row execute function private.notify_project_message();

create or replace function private.notify_contractor_interest()
returns trigger
language plpgsql
security definer
set search_path=''
as $$
declare
 project_title text;
begin
 select title into project_title from public.projects where id=new.project_id;
 if tg_op='INSERT' and new.status='pending' then
  perform private.create_renova_notification(
   (select client_id from public.projects where id=new.project_id),
   new.project_id,'new_contractor_interest','Izvođač je zainteresiran',
   'Izvođač je poslao iskaz interesa za projekt "'||coalesce(project_title,'Renovacija')||'".'
  );
 elsif tg_op='UPDATE' and old.status is distinct from new.status and new.status in ('accepted','declined') then
  perform private.create_renova_notification(
   new.contractor_id,new.project_id,
   case when new.status='accepted' then 'contractor_interest_accepted' else 'contractor_interest_declined' end,
   case when new.status='accepted' then 'Interes je prihvaćen' else 'Interes nije prihvaćen' end,
   case when new.status='accepted'
    then 'Klijent je prihvatio tvoj iskaz interesa za projekt "'||coalesce(project_title,'Renovacija')||'".'
    else 'Klijent nije prihvatio tvoj iskaz interesa za projekt "'||coalesce(project_title,'Renovacija')||'".'
   end
  );
 end if;
 return new;
end;
$$;

drop trigger if exists notify_client_contractor_interest on public.contractor_interests;
create trigger notify_client_contractor_interest
after insert on public.contractor_interests
for each row execute function private.notify_contractor_interest();

drop trigger if exists notify_contractor_interest_decision on public.contractor_interests;
create trigger notify_contractor_interest_decision
after update of status on public.contractor_interests
for each row execute function private.notify_contractor_interest();

revoke all on function private.notify_project_message() from public,anon,authenticated;
revoke all on function private.notify_contractor_interest() from public,anon,authenticated;
