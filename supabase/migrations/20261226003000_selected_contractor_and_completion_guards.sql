create or replace function public.request_project_task_completion(p_task_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
  v_project_id uuid;
begin
  if v_user_id is null then
    raise exception 'Za ovu radnju moraš biti prijavljen/a.';
  end if;

  if (select private.current_profile_role()) is distinct from 'contractor'::public.user_role then
    raise exception 'Samo izvođač može prijaviti dovršetak zadatka.';
  end if;

  select t.project_id into v_project_id
  from public.project_tasks t
  join public.projects p on p.id = t.project_id
  where t.id = p_task_id
    and t.is_completed = false
    and p.status <> 'completed'::public.project_status
    and (select private.is_project_member(t.project_id))
    and exists (
      select 1 from public.quotes q
      where q.project_id = t.project_id
        and q.contractor_id = v_user_id
        and q.status = 'accepted'
    );

  if v_project_id is null then
    raise exception 'Samo odabrani izvođač s prihvaćenom ponudom može prijaviti dovršetak aktivnog zadatka.';
  end if;

  update public.project_tasks
  set completion_requested_at = now(),
      completion_requested_by = v_user_id
  where id = p_task_id
    and is_completed = false;
end;
$$;

create or replace function private.guard_project_client_updates()
returns trigger
language plpgsql
set search_path = ''
as $
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  if current_setting('renova.allow_project_completion', true) = 'on' then
    if new.client_id is distinct from old.client_id
       or new.progress_percent is distinct from old.progress_percent
       or new.created_at is distinct from old.created_at
       or new.status is distinct from 'completed'::public.project_status
       or old.status = 'completed'::public.project_status
       or old.client_id is distinct from auth.uid() then
      raise exception 'Neispravna ili neovlaštena potvrda završetka projekta'
        using errcode = '42501';
    end if;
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
$;

create or replace function public.complete_project(p_project_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Potrebna je prijava.';
  end if;

  perform 1
  from public.projects p
  where p.id = p_project_id
    and p.client_id = auth.uid()
  for update;

  if not found then
    raise exception 'Projekt može završiti samo njegov klijent.';
  end if;

  if not exists (
    select 1 from public.quotes q
    where q.project_id = p_project_id and q.status = 'accepted'
  ) then
    raise exception 'Projekt može završiti samo klijent nakon prihvaćanja ponude.';
  end if;

  if exists (
    select 1 from public.project_tasks t
    where t.project_id = p_project_id and t.is_completed = false
  ) then
    raise exception 'Prije završetka projekta klijent mora potvrditi dovršetak svih zadataka ili ukloniti zadatke koji nisu dio dogovorenih radova.';
  end if;

  perform set_config('renova.allow_project_completion', 'on', true);

  update public.projects
  set status = 'completed'
  where id = p_project_id and client_id = auth.uid();

  perform set_config('renova.allow_project_completion', 'off', true);
end;
$$;

revoke all on function public.request_project_task_completion(uuid) from public, anon;
grant execute on function public.request_project_task_completion(uuid) to authenticated;
revoke all on function public.complete_project(uuid) from public, anon;
grant execute on function public.complete_project(uuid) to authenticated;


drop policy if exists "Only project owner adds tasks" on public.project_tasks;
create policy "Only project owner adds tasks"
on public.project_tasks for insert to authenticated
with check (
  created_by = (select auth.uid())
  and exists (
    select 1 from public.projects p
    where p.id = project_tasks.project_id
      and p.client_id = (select auth.uid())
      and p.status <> 'completed'::public.project_status
  )
);

drop policy if exists "Only project owner deletes tasks" on public.project_tasks;
create policy "Only project owner deletes tasks"
on public.project_tasks for delete to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_tasks.project_id
      and p.client_id = (select auth.uid())
      and p.status <> 'completed'::public.project_status
  )
);

drop policy if exists "Only project owner updates tasks" on public.project_tasks;
create policy "Only project owner updates tasks"
on public.project_tasks for update to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_tasks.project_id
      and p.client_id = (select auth.uid())
      and p.status <> 'completed'::public.project_status
  )
)
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_tasks.project_id
      and p.client_id = (select auth.uid())
      and p.status <> 'completed'::public.project_status
  )
);
