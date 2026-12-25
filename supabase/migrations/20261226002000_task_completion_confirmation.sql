alter table public.project_tasks
  add column if not exists completion_requested_at timestamptz,
  add column if not exists completion_requested_by uuid references auth.users(id) on delete set null;

create index if not exists project_tasks_pending_completion_idx
  on public.project_tasks (project_id, completion_requested_at)
  where completion_requested_at is not null and is_completed = false;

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
    and (select private.is_project_member(t.project_id));

  if v_project_id is null then
    raise exception 'Zadatak nije dostupan ili više nije aktivan.';
  end if;

  update public.project_tasks
  set completion_requested_at = now(),
      completion_requested_by = v_user_id
  where id = p_task_id
    and is_completed = false;
end;
$$;

create or replace function public.review_project_task_completion(
  p_task_id uuid,
  p_approve boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Za ovu radnju moraš biti prijavljen/a.';
  end if;

  update public.project_tasks t
  set is_completed = p_approve,
      completion_requested_at = null,
      completion_requested_by = null
  from public.projects p
  where t.id = p_task_id
    and p.id = t.project_id
    and p.client_id = v_user_id
    and p.status <> 'completed'::public.project_status
    and t.is_completed = false
    and t.completion_requested_at is not null;

  if not found then
    raise exception 'Nema zahtjeva za dovršetak koji možeš potvrditi ili vratiti na doradu.';
  end if;
end;
$$;

revoke all on function public.request_project_task_completion(uuid) from public, anon;
revoke all on function public.review_project_task_completion(uuid, boolean) from public, anon;
grant execute on function public.request_project_task_completion(uuid) to authenticated;
grant execute on function public.review_project_task_completion(uuid, boolean) to authenticated;
