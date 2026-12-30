-- A project membership authorizes project access, not access to other contractors'
-- conversations. A direct message has one exact client/contractor pair.
-- Legacy rows have no reliable audience; keep them, but never reconstruct a
-- recipient from current project membership. NULL recipients stay hidden.
begin;

alter table public.project_messages
  add column recipient_id uuid references public.profiles(id) on delete set null;
comment on column public.project_messages.recipient_id is
  'Exact conversation recipient; NULL means legacy/unassigned and is not readable by application users.';

create index project_messages_private_pair_idx
  on public.project_messages(project_id, sender_id, recipient_id, created_at, id)
  where recipient_id is not null;
create index project_messages_private_inbox_idx
  on public.project_messages(recipient_id, created_at desc)
  where recipient_id is not null;

alter table public.project_messages enable row level security;
drop policy if exists "Project members read messages" on public.project_messages;
drop policy if exists "Project members send messages" on public.project_messages;

-- This restrictive rule must hold in addition to any permissive rule. It
-- validates the exact owner ↔ connected contractor pair against server-owned
-- membership records. Membership and project RLS remain in force; no new
-- SECURITY DEFINER functions or privileged browser keys are needed.
create policy "Direct conversation requires exact connected parties"
on public.project_messages as restrictive for all to authenticated
using (
  recipient_id is not null
  and sender_id <> recipient_id
  and ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id)
  and exists (
    select 1
    from public.projects p
    join public.project_members pm
      on pm.project_id = p.id and pm.member_role = 'contractor'
    where p.id = project_messages.project_id
      and (
        (p.client_id = project_messages.sender_id and pm.user_id = project_messages.recipient_id)
        or
        (p.client_id = project_messages.recipient_id and pm.user_id = project_messages.sender_id)
      )
  )
)
with check (
  recipient_id is not null
  and sender_id <> recipient_id
  and (select auth.uid()) = sender_id
  and exists (
    select 1
    from public.projects p
    join public.project_members pm
      on pm.project_id = p.id and pm.member_role = 'contractor'
    where p.id = project_messages.project_id
      and (
        (p.client_id = project_messages.sender_id and pm.user_id = project_messages.recipient_id)
        or
        (p.client_id = project_messages.recipient_id and pm.user_id = project_messages.sender_id)
      )
  )
);

create policy "Conversation parties read direct messages"
on public.project_messages for select to authenticated
using ((select auth.uid()) = sender_id or (select auth.uid()) = recipient_id);

create policy "Actor sends own direct message"
on public.project_messages for insert to authenticated
with check ((select auth.uid()) = sender_id);

-- Application accounts may not mutate history, forge IDs or backdate messages.
-- Keep privileged maintenance access as-is.
revoke all on public.project_messages from public, anon, authenticated;
grant select on public.project_messages to authenticated;
grant insert (project_id, sender_id, recipient_id, body)
  on public.project_messages to authenticated;

commit;
