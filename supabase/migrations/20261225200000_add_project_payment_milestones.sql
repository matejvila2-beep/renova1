-- Progress and payment schedule only. RENOVA does not collect, hold, or transfer funds.
create table if not exists public.project_payment_milestones (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  quote_id uuid not null references public.quotes(id) on delete cascade,
  contractor_id uuid not null references public.profiles(id) on delete restrict,
  title text not null,
  amount_eur numeric(12,2) not null check (amount_eur > 0),
  due_date date,
  sort_order integer not null check (sort_order between 1 and 12),
  status text not null default 'planned' check (status in ('planned','in_progress','submitted','approved','changes_requested')),
  completion_note text,
  review_note text,
  submitted_at timestamptz,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint payment_milestone_title_length check (char_length(btrim(title)) between 2 and 120),
  constraint payment_milestone_notes_length check (
    (completion_note is null or char_length(completion_note) <= 2000)
    and (review_note is null or char_length(review_note) <= 1000)
  ),
  unique (quote_id, sort_order)
);
create index if not exists project_payment_milestones_project_order_idx
  on public.project_payment_milestones(project_id, sort_order);

alter table public.project_payment_milestones enable row level security;
revoke all on public.project_payment_milestones from anon, public;
grant select, insert, update on public.project_payment_milestones to authenticated;

drop policy if exists "Project parties read payment milestones" on public.project_payment_milestones;
create policy "Project parties read payment milestones"
  on public.project_payment_milestones for select to authenticated
  using (
    exists (select 1 from public.projects p where p.id = project_id and p.client_id = (select auth.uid()))
    or contractor_id = (select auth.uid())
  );

drop policy if exists "Project client creates payment milestones" on public.project_payment_milestones;
create policy "Project client creates payment milestones"
  on public.project_payment_milestones for insert to authenticated
  with check (
    exists (
      select 1 from public.projects p
      join public.quotes q on q.project_id = p.id
      where p.id = project_id and p.client_id = (select auth.uid())
        and q.id = quote_id and q.contractor_id = contractor_id
        and q.status = 'accepted'
    )
    and status = 'planned'
    and completion_note is null and review_note is null
    and submitted_at is null and reviewed_at is null
  );

drop policy if exists "Contractor submits milestone completion" on public.project_payment_milestones;
create policy "Contractor submits milestone completion"
  on public.project_payment_milestones for update to authenticated
  using (contractor_id = (select auth.uid()))
  with check (contractor_id = (select auth.uid()));

drop policy if exists "Client reviews submitted milestone" on public.project_payment_milestones;
create policy "Client reviews submitted milestone"
  on public.project_payment_milestones for update to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.client_id = (select auth.uid())))
  with check (exists (select 1 from public.projects p where p.id = project_id and p.client_id = (select auth.uid())));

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
  else
    raise exception 'Only the project client or accepted contractor may update a milestone';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_project_payment_milestone_update() from public, anon, authenticated;
drop trigger if exists guard_project_payment_milestone_update on public.project_payment_milestones;
create trigger guard_project_payment_milestone_update
before update on public.project_payment_milestones
for each row execute function private.guard_project_payment_milestone_update();

create or replace function public.create_project_payment_plan(p_quote_id uuid, p_milestones jsonb)
returns setof public.project_payment_milestones
language plpgsql
security invoker
set search_path = ''
as $$
declare
  quote_row public.quotes%rowtype;
  project_row public.projects%rowtype;
  row_item jsonb;
  item_count integer;
  total_amount numeric(12,2);
  idx integer := 0;
  clean_title text;
  clean_amount numeric(12,2);
  clean_date date;
begin
  select * into quote_row from public.quotes where id = p_quote_id and status = 'accepted';
  if not found then raise exception 'An accepted quote is required'; end if;

  select * into project_row from public.projects where id = quote_row.project_id and client_id = (select auth.uid());
  if not found then raise exception 'Only the project client can create the payment plan'; end if;

  if exists (select 1 from public.project_payment_milestones where quote_id = p_quote_id) then
    raise exception 'A payment plan already exists for this accepted quote';
  end if;
  if jsonb_typeof(p_milestones) <> 'array' then raise exception 'Milestones must be an array'; end if;
  item_count := jsonb_array_length(p_milestones);
  if item_count < 2 or item_count > 12 then raise exception 'Add between 2 and 12 milestones'; end if;

  select coalesce(sum((value->>'amount_eur')::numeric),0) into total_amount
  from jsonb_array_elements(p_milestones);
  if round(total_amount,2) <> round(quote_row.total_eur,2) then
    raise exception 'Milestone amounts must equal the accepted quote total';
  end if;

  for row_item in select value from jsonb_array_elements(p_milestones) loop
    idx := idx + 1;
    clean_title := btrim(coalesce(row_item->>'title',''));
    clean_amount := (row_item->>'amount_eur')::numeric;
    clean_date := nullif(row_item->>'due_date','')::date;
    if char_length(clean_title) not between 2 and 120 or clean_amount <= 0 then
      raise exception 'Each milestone needs a title and positive amount';
    end if;
    insert into public.project_payment_milestones
      (project_id, quote_id, contractor_id, title, amount_eur, due_date, sort_order)
    values
      (quote_row.project_id, quote_row.id, quote_row.contractor_id, clean_title, round(clean_amount,2), clean_date, idx);
  end loop;

  return query select * from public.project_payment_milestones
    where quote_id = p_quote_id order by sort_order;
end;
$$;
revoke all on function public.create_project_payment_plan(uuid,jsonb) from public, anon;
grant execute on function public.create_project_payment_plan(uuid,jsonb) to authenticated;

-- Require the complete schedule total to match the accepted quote at transaction commit.
create or replace function private.check_project_payment_plan_total()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_quote uuid;
  expected_total numeric(12,2);
  actual_total numeric(12,2);
begin
  target_quote := coalesce(new.quote_id, old.quote_id);
  select total_eur into expected_total from public.quotes where id = target_quote;
  select coalesce(sum(amount_eur),0) into actual_total
    from public.project_payment_milestones where quote_id = target_quote;
  if round(actual_total,2) <> round(expected_total,2) then
    raise exception 'Payment milestone total must equal the accepted quote total';
  end if;
  return null;
end;
$$;
revoke all on function private.check_project_payment_plan_total() from public, anon, authenticated;
drop trigger if exists check_project_payment_plan_total on public.project_payment_milestones;
create constraint trigger check_project_payment_plan_total
after insert on public.project_payment_milestones
deferrable initially deferred
for each row execute function private.check_project_payment_plan_total();
