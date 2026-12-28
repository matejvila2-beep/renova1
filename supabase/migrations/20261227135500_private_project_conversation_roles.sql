begin;

-- Keep general project membership rules unchanged; chat has a narrower audience.
create or replace function private.can_use_project_conversation(pid uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.projects p
    join public.profiles u on u.id = (select auth.uid())
    where p.id = pid
      and (
        (u.role = 'client' and p.client_id = u.id)
        or (
          u.role = 'contractor' and p.client_id <> u.id
          and exists (
            select 1
            from public.project_members m
            where m.project_id = p.id and m.user_id = u.id and m.member_role = 'contractor'
          )
        )
      )
  );
$function$;

revoke all on function private.can_use_project_conversation(uuid) from public, anon, authenticated;
grant execute on function private.can_use_project_conversation(uuid) to authenticated;

drop policy if exists "Project members read messages" on public.project_messages;
drop policy if exists "Project members send messages" on public.project_messages;

create policy "Project members read messages"
on public.project_messages for select to authenticated
using ((select private.can_use_project_conversation(project_messages.project_id)));

create policy "Project members send messages"
on public.project_messages for insert to authenticated
with check (
  sender_id = (select auth.uid())
  and (select private.can_use_project_conversation(project_messages.project_id))
);

commit;
