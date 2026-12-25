-- Prevent contractor interest dates from being set in the past.
-- Use Zagreb's calendar date so validation matches the user-facing date picker.
create or replace function public.express_contractor_interest(
 p_project_id uuid,
 p_start_date date default null,
 p_end_date date default null,
 p_message text default null
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare v_user uuid:=auth.uid(); v_client uuid; v_title text; v_id uuid;
begin
 if v_user is null then raise exception 'Prijavi se za iskazivanje interesa.'; end if;
 if not exists(select 1 from public.profiles where id=v_user and role='contractor'::public.user_role) then raise exception 'Interes može poslati samo izvođač.'; end if;
 if not exists(select 1 from public.contractor_profiles where user_id=v_user) then raise exception 'Prije slanja interesa dovrši profil izvođača.'; end if;
 if p_start_date is not null and p_start_date < (now() at time zone 'Europe/Zagreb')::date then raise exception 'Početak radova ne može biti u prošlosti.'; end if;
 if p_end_date is not null and p_end_date < (now() at time zone 'Europe/Zagreb')::date then raise exception 'Završetak radova ne može biti u prošlosti.'; end if;
 if p_start_date is not null and p_end_date is not null and p_end_date<p_start_date then raise exception 'Predloženi završetak ne može biti prije početka.'; end if;
 if p_message is not null and char_length(btrim(p_message))>1500 then raise exception 'Poruka može imati najviše 1.500 znakova.'; end if;
 select client_id,title into v_client,v_title from public.projects where id=p_project_id and status='open';
 if v_client is null then raise exception 'Projekt više nije otvoren za interes izvođača.'; end if;
 insert into public.contractor_interests(project_id,contractor_id,proposed_start_date,proposed_end_date,message,status)
 values(p_project_id,v_user,p_start_date,p_end_date,nullif(btrim(p_message),''),'pending')
 on conflict(project_id,contractor_id) do update set proposed_start_date=excluded.proposed_start_date,proposed_end_date=excluded.proposed_end_date,message=excluded.message,status='pending',updated_at=now()
 returning id into v_id;
 insert into public.notifications(user_id,project_id,notification_type,title,body,href)
 values(v_client,p_project_id,'new_project_inquiry','Izvođač je zainteresiran','Izvođač je zainteresiran za projekt "'||v_title||'" i predložio je termin rada. Otvori projekt za detalje.','/projekt/'||p_project_id::text);
 return v_id;
end; $function$;
