-- Review against the live ledger and message triggers before any rollout.
-- Existing messages have no recorded recipient. Do not infer one from today's membership.
begin;
alter table public.project_messages add column recipient_id uuid references public.profiles(id) on delete set null;
alter table public.project_messages enable row level security;
create index project_messages_pair_idx on public.project_messages(project_id, recipient_id, sender_id, created_at);

create function private.project_message_pair(pid uuid, sender uuid, recipient uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.projects p
    join public.profiles owner_profile on owner_profile.id=p.client_id and owner_profile.role='client'
    join public.project_members m on m.project_id=p.id and m.member_role='contractor'
    join public.profiles worker on worker.id=m.user_id and worker.role='contractor'
    where p.id=pid and (select auth.uid()) in (sender,recipient)
      and ((sender=p.client_id and recipient=m.user_id)
        or (recipient=p.client_id and sender=m.user_id))
  )
$$;
revoke all on function private.project_message_pair(uuid,uuid,uuid) from public, anon;
grant execute on function private.project_message_pair(uuid,uuid,uuid) to authenticated;

-- Restrictive policies also constrain any older permissive membership policies.
revoke all on public.project_messages from public, anon;
revoke update, delete, truncate on public.project_messages from authenticated;
create policy "Only the addressed pair can read" on public.project_messages
as restrictive for select to authenticated
using (private.project_message_pair(project_id,sender_id,recipient_id));
create policy "Only the sender can address their peer" on public.project_messages
as restrictive for insert to authenticated
with check (sender_id=(select auth.uid()) and private.project_message_pair(project_id,sender_id,recipient_id));
commit;
