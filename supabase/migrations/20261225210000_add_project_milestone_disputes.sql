-- Dispute and response trail for milestone reviews; no payment custody or arbitration promise.
create table if not exists public.project_milestone_disputes (
 id uuid primary key default gen_random_uuid(),
 milestone_id uuid not null references public.project_payment_milestones(id) on delete cascade,
 project_id uuid not null references public.projects(id) on delete cascade,
 opened_by uuid not null references public.profiles(id) on delete restrict,
 reason text not null,
 status text not null default 'open' check(status in ('open','responded','resolved')),
 contractor_response text,
 resolution_note text,
 resolved_by uuid references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 responded_at timestamptz,
 resolved_at timestamptz,
 constraint dispute_reason_length check(char_length(btrim(reason)) between 10 and 2000),
 constraint dispute_response_length check(contractor_response is null or char_length(contractor_response)<=2000),
 constraint dispute_resolution_length check(resolution_note is null or char_length(resolution_note)<=2000)
);
create index if not exists project_milestone_disputes_project_created_idx
 on public.project_milestone_disputes(project_id,created_at desc);
alter table public.project_milestone_disputes enable row level security;
revoke all on public.project_milestone_disputes from anon,public;
grant select,insert,update on public.project_milestone_disputes to authenticated;

drop policy if exists "Project parties read milestone disputes" on public.project_milestone_disputes;
create policy "Project parties read milestone disputes" on public.project_milestone_disputes
 for select to authenticated using (
  exists(select 1 from public.projects p where p.id=project_id and p.client_id=(select auth.uid()))
  or exists(select 1 from public.project_payment_milestones m where m.id=milestone_id and m.contractor_id=(select auth.uid()))
  or private.current_profile_role() = 'admin'::public.user_role
 );
drop policy if exists "Client opens milestone dispute" on public.project_milestone_disputes;
create policy "Client opens milestone dispute" on public.project_milestone_disputes
 for insert to authenticated with check (
  opened_by=(select auth.uid())
  and status='open'
  and contractor_response is null and resolution_note is null and resolved_by is null
  and exists(
   select 1 from public.projects p
   join public.project_payment_milestones m on m.project_id=p.id
   where p.id=project_id and p.client_id=(select auth.uid())
    and m.id=milestone_id and m.status in ('submitted','approved','changes_requested')
  )
 );
drop policy if exists "Contractor responds to milestone dispute" on public.project_milestone_disputes;
create policy "Contractor responds to milestone dispute" on public.project_milestone_disputes
 for update to authenticated using (
  status='open' and exists(select 1 from public.project_payment_milestones m where m.id=milestone_id and m.contractor_id=(select auth.uid()))
 ) with check (
  status='responded' and contractor_response is not null and char_length(btrim(contractor_response))>=5
  and resolved_by is null and resolution_note is null
 );
drop policy if exists "Admin resolves milestone dispute" on public.project_milestone_disputes;
create policy "Admin resolves milestone dispute" on public.project_milestone_disputes
 for update to authenticated using (
  private.current_profile_role() = 'admin'::public.user_role and status in ('open','responded')
 ) with check (
  private.current_profile_role() = 'admin'::public.user_role and status='resolved'
  and resolution_note is not null and char_length(btrim(resolution_note))>=5
  and resolved_by=(select auth.uid()) and resolved_at is not null
 );

create or replace function private.guard_project_milestone_dispute_update()
returns trigger language plpgsql set search_path=''
as $$
declare is_contractor boolean;
begin
 if new.id is distinct from old.id or new.milestone_id is distinct from old.milestone_id
  or new.project_id is distinct from old.project_id or new.opened_by is distinct from old.opened_by
  or new.reason is distinct from old.reason or new.created_at is distinct from old.created_at then
  raise exception 'Dispute identity and original report are immutable';
 end if;
 is_contractor := exists(select 1 from public.project_payment_milestones m where m.id=old.milestone_id and m.contractor_id=(select auth.uid()));
 if private.current_profile_role() = 'admin'::public.user_role then
  if old.status not in ('open','responded') or new.status<>'resolved'
   or new.contractor_response is distinct from old.contractor_response
   or new.responded_at is distinct from old.responded_at
   or new.resolution_note is null or char_length(btrim(new.resolution_note))<5
   or new.resolved_by is distinct from (select auth.uid()) or new.resolved_at is null then
   raise exception 'Admin may only resolve an open or responded dispute';
  end if;
 elsif is_contractor then
  if old.status<>'open' or new.status<>'responded'
   or new.contractor_response is null or char_length(btrim(new.contractor_response))<5
   or new.resolution_note is distinct from old.resolution_note
   or new.resolved_by is distinct from old.resolved_by or new.resolved_at is distinct from old.resolved_at
   or new.responded_at is null then
   raise exception 'Contractor may only respond once to an open dispute';
  end if;
 else
  raise exception 'Only the assigned contractor or administrator may update this dispute';
 end if;
 return new;
end;
$$;
revoke all on function private.guard_project_milestone_dispute_update() from public,anon,authenticated;
drop trigger if exists guard_project_milestone_dispute_update on public.project_milestone_disputes;
create trigger guard_project_milestone_dispute_update before update on public.project_milestone_disputes
 for each row execute function private.guard_project_milestone_dispute_update();
