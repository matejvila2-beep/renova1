-- An unresolved issue must be addressed before a submitted milestone can be approved.
create or replace function private.guard_project_payment_milestone_update()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  is_client boolean;
  is_contractor boolean;
begin
  if new.id is distinct from old.id
    or new.project_id is distinct from old.project_id
    or new.quote_id is distinct from old.quote_id
    or new.contractor_id is distinct from old.contractor_id
    or new.title is distinct from old.title
    or new.amount_eur is distinct from old.amount_eur
    or new.due_date is distinct from old.due_date
    or new.sort_order is distinct from old.sort_order
    or new.created_at is distinct from old.created_at then
    raise exception 'Milestone identity and agreed amount cannot be changed';
  end if;

  select exists (select 1 from public.projects p where p.id = old.project_id and p.client_id = (select auth.uid()))
    into is_client;
  is_contractor := old.contractor_id = (select auth.uid());

  if is_contractor and not is_client then
    if new.status <> 'submitted'
      or old.status not in ('planned','in_progress','changes_requested')
      or new.completion_note is null
      or char_length(btrim(new.completion_note)) < 5
      or new.review_note is distinct from old.review_note
      or new.reviewed_at is distinct from old.reviewed_at
      or new.submitted_at is null then
      raise exception 'Contractor may only submit completion details for an active milestone';
    end if;
  elsif is_client then
    if old.status <> 'submitted'
      or new.status not in ('approved','changes_requested')
      or new.completion_note is distinct from old.completion_note
      or new.submitted_at is distinct from old.submitted_at
      or new.reviewed_at is null then
      raise exception 'Client may only approve a submitted milestone or request changes';
    end if;
    if new.status = 'approved' and exists (
      select 1 from public.project_milestone_disputes d
      where d.milestone_id = old.id and d.status in ('open','responded')
    ) then
      raise exception 'Resolve the open milestone dispute before approval';
    end if;
  else
    raise exception 'Only the project client or accepted contractor may update a milestone';
  end if;
  return new;
end;
$$;
