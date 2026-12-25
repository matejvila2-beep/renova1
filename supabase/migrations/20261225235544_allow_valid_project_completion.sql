CREATE OR REPLACE FUNCTION private.guard_project_client_updates()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
  -- Internal nested triggers may update status/progress after quote or progress events.
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  -- Only the postgres-owned completion helper sends this authenticated, first-level transition.
  -- Direct client updates keep the protected-field rule.
  if current_user = 'postgres'
     and auth.uid() = old.client_id
     and new.client_id is not distinct from old.client_id
     and new.created_at is not distinct from old.created_at
     and new.progress_percent is not distinct from old.progress_percent
     and old.status in ('quoted','in_progress')
     and new.status = 'completed'
     and exists (select 1 from public.quotes q where q.project_id=old.id and q.status='accepted')
  then
    return new;
  end if;

  if auth.uid() is not null then
    if new.client_id is distinct from old.client_id
       or new.status is distinct from old.status
       or new.progress_percent is distinct from old.progress_percent
       or new.created_at is distinct from old.created_at then
      raise exception 'Protected project fields can only be changed by internal workflows'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$function$;

create or replace function private.complete_owned_project(p_project_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $completion$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null then
    raise exception 'Potrebna je prijava.' using errcode = '42501';
  end if;

  update public.projects p
     set status = 'completed'
   where p.id = p_project_id
     and p.client_id = v_owner
     and p.status in ('quoted','in_progress')
     and exists (
       select 1 from public.quotes q where q.project_id = p.id and q.status = 'accepted'
     );
  if found then return; end if;

  -- A repeat request is safe for the same owner after a confirmed completion.
  if exists (
    select 1 from public.projects p where p.id=p_project_id and p.client_id=v_owner and p.status='completed'
      and exists (select 1 from public.quotes q where q.project_id=p.id and q.status='accepted')
  ) then return; end if;

  raise exception 'Projekt može završiti samo klijent nakon prihvaćanja ponude.'
    using errcode = '42501';
end;
$completion$;

alter function private.complete_owned_project(uuid) owner to postgres;
revoke all on function private.complete_owned_project(uuid) from public, anon, authenticated;
grant execute on function private.complete_owned_project(uuid) to authenticated;

create or replace function public.complete_project(p_project_id uuid)
returns void
language sql
security invoker
set search_path = ''
as $completion_api$
  select private.complete_owned_project(p_project_id);
$completion_api$;

revoke all on function public.complete_project(uuid) from public, anon, authenticated;
grant execute on function public.complete_project(uuid) to authenticated;
