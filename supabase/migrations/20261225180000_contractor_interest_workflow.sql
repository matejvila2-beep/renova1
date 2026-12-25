begin;
create table if not exists public.contractor_interests (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.projects(id) on delete cascade,
 contractor_id uuid not null references auth.users(id) on delete cascade,
 proposed_start_date date,
 proposed_end_date date,
 message text,
 status text not null default 'pending' check (status in ('pending','accepted','declined','withdrawn')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(project_id, contractor_id),
 check (proposed_end_date is null or proposed_start_date is null or proposed_end_date >= proposed_start_date),
 check (message is null or char_length(message) <= 1500)
);
alter table public.contractor_interests enable row level security;
drop policy if exists "Project clients and interested contractors read interests" on public.contractor_interests;
create policy "Project clients and interested contractors read interests"
on public.contractor_interests for select to authenticated
using (contractor_id = (select auth.uid()) or exists (
 select 1 from public.projects p where p.id=contractor_interests.project_id and p.client_id=(select auth.uid())
));
create or replace function public.express_contractor_interest(
 p_project_id uuid, p_start_date date default null, p_end_date date default null, p_message text default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare v_user uuid:=auth.uid(); v_client uuid; v_title text; v_id uuid;
begin
 if v_user is null then raise exception 'Prijavi se za iskazivanje interesa.'; end if;
 if not exists(select 1 from public.profiles where id=v_user and role='contractor'::public.user_role)
 then raise exception 'Interes može poslati samo izvođač.'; end if;
 if not exists(select 1 from public.contractor_profiles where user_id=v_user)
 then raise exception 'Prije slanja interesa dovrši profil izvođača.'; end if;
 if p_start_date is not null and p_end_date is not null and p_end_date<p_start_date
 then raise exception 'Predloženi završetak ne može biti prije početka.'; end if;
 if p_message is not null and char_length(btrim(p_message))>1500 then raise exception 'Poruka može imati najviše 1.500 znakova.'; end if;
 select client_id,title into v_client,v_title from public.projects where id=p_project_id and status='open';
 if v_client is null then raise exception 'Projekt više nije otvoren za interes izvođača.'; end if;
 insert into public.contractor_interests(project_id,contractor_id,proposed_start_date,proposed_end_date,message,status)
 values(p_project_id,v_user,p_start_date,p_end_date,nullif(btrim(p_message),''),'pending')
 on conflict(project_id,contractor_id) do update set proposed_start_date=excluded.proposed_start_date,
 proposed_end_date=excluded.proposed_end_date,message=excluded.message,status='pending',updated_at=now()
 returning id into v_id;
 insert into public.notifications(user_id,project_id,notification_type,title,body,href)
 values(v_client,p_project_id,'new_project_inquiry','Izvođač je zainteresiran',
  'Izvođač je zainteresiran za projekt "'||v_title||'" i predložio je termin rada. Otvori projekt za detalje.',
  '/projekt/'||p_project_id::text);
 return v_id;
end; $$;
create or replace function public.decide_contractor_interest(p_interest_id uuid,p_decision text)
returns void language plpgsql security definer set search_path='' as $$
declare v_client uuid:=auth.uid(); v_project uuid; v_contractor uuid; v_title text;
begin
 if v_client is null then raise exception 'Prijavi se.'; end if;
 if p_decision not in ('accepted','declined') then raise exception 'Neispravna odluka.'; end if;
 select i.project_id,i.contractor_id,p.title into v_project,v_contractor,v_title
 from public.contractor_interests i join public.projects p on p.id=i.project_id
 where i.id=p_interest_id and p.client_id=v_client and i.status='pending' for update of i;
 if v_project is null then raise exception 'Interes nije pronađen ili je već obrađen.'; end if;
 update public.contractor_interests set status=p_decision,updated_at=now() where id=p_interest_id;
 if p_decision='accepted' then
  insert into public.project_members(project_id,user_id,member_role) values(v_project,v_contractor,'contractor')
  on conflict(project_id,user_id) do nothing;
 end if;
 insert into public.notifications(user_id,project_id,notification_type,title,body,href)
 values(v_contractor,v_project,'new_project_inquiry',
  case when p_decision='accepted' then 'Klijent želi razgovarati o projektu' else 'Klijent je odbio interes' end,
  case when p_decision='accepted' then 'Klijent je prihvatio tvoj interes za "'||v_title||'". Možete dogovoriti detalje; promjene projekta i dalje odobrava klijent.'
  else 'Klijent trenutačno nije prihvatio tvoj interes za "'||v_title||'".' end,
  '/projekt/'||v_project::text);
end; $$;
grant execute on function public.express_contractor_interest(uuid,date,date,text) to authenticated;
grant execute on function public.decide_contractor_interest(uuid,text) to authenticated;
commit;