-- Real-time project conversations and client-approved schedule changes.
do $$
begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime')
 and not exists(select 1 from pg_publication p join pg_publication_rel pr on pr.prpubid=p.oid join pg_class c on c.oid=pr.prrelid join pg_namespace n on n.oid=c.relnamespace where p.pubname='supabase_realtime' and n.nspname='public' and c.relname='project_messages') then
  alter publication supabase_realtime add table public.project_messages;
 end if;
end $$;

create table if not exists public.project_schedule_change_requests (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 task_id uuid not null references public.project_tasks(id) on delete cascade,
 accepted_quote_id uuid not null references public.quotes(id) on delete restrict,
 contractor_id uuid not null references public.profiles(id) on delete restrict,
 client_id uuid not null references public.profiles(id) on delete cascade,
 original_start date, original_end date,
 proposed_start date not null, proposed_end date not null,
 reason text not null check(char_length(btrim(reason)) between 5 and 1200),
 status text not null default 'pending' check(status in ('pending','accepted','rejected')),
 decision_note text check(decision_note is null or char_length(decision_note)<=1000),
 created_at timestamptz not null default now(), decided_at timestamptz,
 constraint project_schedule_change_dates_check check(proposed_start<=proposed_end),
 constraint project_schedule_change_decision_check check((status='pending' and decided_at is null) or (status in ('accepted','rejected') and decided_at is not null))
);
create index if not exists project_schedule_change_project_created_idx on public.project_schedule_change_requests(project_id,created_at desc);
create unique index if not exists project_schedule_change_one_pending_per_task_idx on public.project_schedule_change_requests(task_id) where status='pending';
alter table public.project_schedule_change_requests enable row level security;
revoke all on public.project_schedule_change_requests from public,anon,authenticated;
grant select on public.project_schedule_change_requests to authenticated;
grant all on public.project_schedule_change_requests to service_role;
create policy "Project participants read schedule change requests" on public.project_schedule_change_requests for select to authenticated
using(client_id=(select auth.uid()) or contractor_id=(select auth.uid()) or (select private.current_profile_role())='admin'::public.user_role);

create or replace function public.submit_project_schedule_change(p_project_id uuid,p_task_id uuid,p_proposed_start date,p_proposed_end date,p_reason text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 v_user_id uuid:=auth.uid(); v_project public.projects%rowtype; v_quote public.quotes%rowtype; v_task public.project_tasks%rowtype; v_request_id uuid;
begin
 if v_user_id is null or (select private.current_profile_role()) is distinct from 'contractor'::public.user_role then raise exception 'Samo prijavljeni izvođač može predložiti promjenu roka.'; end if;
 if p_proposed_start is null or p_proposed_end is null or p_proposed_start>p_proposed_end then raise exception 'Unesi valjan početak i završetak predloženog termina.'; end if;
 if p_reason is null or char_length(btrim(p_reason)) not between 5 and 1200 then raise exception 'Objasni razlog promjene roka (5–1200 znakova).'; end if;
 select * into v_project from public.projects where id=p_project_id for update;
 if not found or v_project.status not in ('quoted'::public.project_status,'in_progress'::public.project_status) then raise exception 'Rokove može mijenjati samo na aktivnom projektu.'; end if;
 select * into v_quote from public.quotes where project_id=p_project_id and contractor_id=v_user_id and status='accepted' order by created_at desc limit 1 for share;
 if not found then raise exception 'Samo izvođač s prihvaćenom ponudom može predložiti novi rok.'; end if;
 select * into v_task from public.project_tasks where id=p_task_id and project_id=p_project_id for update;
 if not found or v_task.is_completed then raise exception 'Možeš predložiti promjenu samo za nedovršenu fazu ovog projekta.'; end if;
 insert into public.project_schedule_change_requests(project_id,task_id,accepted_quote_id,contractor_id,client_id,original_start,original_end,proposed_start,proposed_end,reason)
 values(p_project_id,p_task_id,v_quote.id,v_user_id,v_project.client_id,v_task.planned_start,v_task.planned_end,p_proposed_start,p_proposed_end,btrim(p_reason)) returning id into v_request_id;
 return v_request_id;
end $$;

create or replace function public.decide_project_schedule_change(p_request_id uuid,p_decision text,p_note text default null)
returns void language plpgsql security definer set search_path='' as $$
declare v_request public.project_schedule_change_requests%rowtype; v_project public.projects%rowtype;
begin
 if auth.uid() is null or p_decision not in ('accepted','rejected') then raise exception 'Odluka nije valjana ili prijava nije aktivna.'; end if;
 if p_note is not null and char_length(p_note)>1000 then raise exception 'Napomena može imati najviše 1000 znakova.'; end if;
 select * into v_request from public.project_schedule_change_requests where id=p_request_id for update;
 if not found or v_request.client_id<>auth.uid() then raise exception 'O promjeni roka može odlučiti samo klijent projekta.'; end if;
 if v_request.status<>'pending' then raise exception 'O ovom prijedlogu već je odlučeno.'; end if;
 select * into v_project from public.projects where id=v_request.project_id for update;
 if not found or v_project.status not in ('quoted'::public.project_status,'in_progress'::public.project_status) then raise exception 'Rok se ne može mijenjati nakon završetka ili otkazivanja projekta.'; end if;
 if not exists(select 1 from public.quotes q where q.id=v_request.accepted_quote_id and q.project_id=v_request.project_id and q.contractor_id=v_request.contractor_id and q.status='accepted') then raise exception 'Ponuda izvođača više nije aktivno prihvaćena.'; end if;
 if not exists(select 1 from public.project_tasks t where t.id=v_request.task_id and t.project_id=v_request.project_id and t.is_completed=false) then raise exception 'Faza je u međuvremenu dovršena ili uklonjena.'; end if;
 if p_decision='accepted' then
  update public.project_tasks set planned_start=v_request.proposed_start,planned_end=v_request.proposed_end where id=v_request.task_id and project_id=v_request.project_id and is_completed=false;
 end if;
 update public.project_schedule_change_requests set status=p_decision,decision_note=nullif(btrim(coalesce(p_note,'')),''),decided_at=now() where id=p_request_id;
end $$;

revoke all on function public.submit_project_schedule_change(uuid,uuid,date,date,text) from public,anon;
grant execute on function public.submit_project_schedule_change(uuid,uuid,date,date,text) to authenticated;
revoke all on function public.decide_project_schedule_change(uuid,text,text) from public,anon;
grant execute on function public.decide_project_schedule_change(uuid,text,text) to authenticated;

create or replace function private.notify_project_schedule_change()
returns trigger language plpgsql security definer set search_path='' as $$
declare v_title text;
begin
 select title into v_title from public.projects where id=new.project_id;
 if tg_op='INSERT' then
  perform private.create_renova_notification(new.client_id,new.project_id,'schedule_change_requested','Izvođač predlaže promjenu termina','Izvođač je predložio novi termin za fazu projekta "'||coalesce(v_title,'Renovacija')||'". Pregledaj razlog i odluči.');
 elsif old.status is distinct from new.status and new.status in ('accepted','rejected') then
  perform private.create_renova_notification(new.contractor_id,new.project_id,case when new.status='accepted' then 'schedule_change_accepted' else 'schedule_change_rejected' end,case when new.status='accepted' then 'Novi termin je prihvaćen' else 'Novi termin nije prihvaćen' end,'Klijent je '||case when new.status='accepted' then 'prihvatio' else 'odbio' end||' tvoj prijedlog promjene termina za projekt "'||coalesce(v_title,'Renovacija')||'".');
 end if;
 return new;
end $$;
drop trigger if exists notify_project_schedule_change on public.project_schedule_change_requests;
create trigger notify_project_schedule_change after insert or update of status on public.project_schedule_change_requests for each row execute function private.notify_project_schedule_change();
revoke all on function private.notify_project_schedule_change() from public,anon,authenticated;
