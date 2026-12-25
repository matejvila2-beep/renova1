-- Event-driven notifications for the core client/contractor project workflow.
-- Notifications are inserted only for the other project party; no email/SMS is sent here.

create or replace function private.notify_quote_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client_id uuid;
  v_project_title text;
begin
  select p.client_id,p.title into v_client_id,v_project_title
  from public.projects p where p.id=new.project_id;

  if tg_op='INSERT' then
    if new.status='sent' then
      perform private.create_renova_notification(
        v_client_id,new.project_id,'new_quote_received',
        'Stigla je nova ponuda',
        'Izvođač je poslao ponudu za projekt "'||coalesce(v_project_title,'Renovacija')||'". Pregledaj cijenu, stavke i rok.'
      );
    end if;
  elsif old.status is distinct from new.status and new.status in ('accepted','rejected') then
    perform private.create_renova_notification(
      new.contractor_id,new.project_id,
      case when new.status='accepted' then 'quote_accepted' else 'quote_rejected' end,
      case when new.status='accepted' then 'Ponuda je prihvaćena' else 'Ponuda nije prihvaćena' end,
      case when new.status='accepted'
        then 'Klijent je prihvatio tvoju ponudu za projekt "'||coalesce(v_project_title,'Renovacija')||'".'
        else 'Klijent je odbio tvoju ponudu za projekt "'||coalesce(v_project_title,'Renovacija')||'".'
      end
    );
  end if;
  return new;
end;
$$;

drop trigger if exists notify_quote_activity on public.quotes;
create trigger notify_quote_activity
after insert or update of status on public.quotes
for each row execute function private.notify_quote_activity();

create or replace function private.notify_change_order_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_project_title text;
begin
  select title into v_project_title from public.projects where id=new.project_id;
  if tg_op='INSERT' then
    perform private.create_renova_notification(
      new.client_id,new.project_id,'change_order_submitted',
      'Prijedlog dodatnih radova',
      'Izvođač je predložio dodatne radove: "'||new.title||'". Provjeri stavke, ukupnu cijenu i dodatno trajanje.'
    );
  elsif old.status is distinct from new.status and new.status in ('accepted','rejected') then
    perform private.create_renova_notification(
      new.contractor_id,new.project_id,
      case when new.status='accepted' then 'change_order_accepted' else 'change_order_rejected' end,
      case when new.status='accepted' then 'Dodatni radovi su odobreni' else 'Dodatni radovi nisu odobreni' end,
      'Klijent je '||case when new.status='accepted' then 'odobrio' else 'odbio' end||
      ' prijedlog "'||new.title||'" za projekt "'||coalesce(v_project_title,'Renovacija')||'".'
    );
  end if;
  return new;
end;
$$;

drop trigger if exists notify_change_order_activity on public.project_change_orders;
create trigger notify_change_order_activity
after insert or update of status on public.project_change_orders
for each row execute function private.notify_change_order_activity();

create or replace function private.notify_task_milestones()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client_id uuid;
  v_contractor_id uuid;
  v_project_title text;
begin
  select p.client_id,p.title into v_client_id,v_project_title
  from public.projects p where p.id=new.project_id;

  if new.completion_requested_at is not null then
    if tg_op='INSERT' or old.completion_requested_at is distinct from new.completion_requested_at then
      perform private.create_renova_notification(
        v_client_id,new.project_id,'task_completion_requested',
        'Izvođač je prijavio završetak faze',
        'Faza "'||new.title||'" označena je spremnom za tvoju provjeru u projektu "'||coalesce(v_project_title,'Renovacija')||'".'
      );
    end if;
  end if;

  if new.is_completed is true and (tg_op='INSERT' or old.is_completed is distinct from new.is_completed) then
    select q.contractor_id into v_contractor_id from public.quotes q
    where q.project_id=new.project_id and q.status='accepted'
    order by q.created_at desc limit 1;
    perform private.create_renova_notification(
      v_contractor_id,new.project_id,'task_completion_confirmed',
      'Klijent je potvrdio završetak faze',
      'Klijent je potvrdio završetak faze "'||new.title||'" u projektu "'||coalesce(v_project_title,'Renovacija')||'".'
    );
  end if;
  return new;
end;
$$;

drop trigger if exists notify_task_milestones on public.project_tasks;
create trigger notify_task_milestones
after insert or update of completion_requested_at,is_completed on public.project_tasks
for each row execute function private.notify_task_milestones();

create or replace function private.notify_project_budget_overrun()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_budget numeric;
  v_total numeric;
  v_client_id uuid;
  v_contractor_id uuid;
  v_project_title text;
begin
  -- Serialize expense inserts per project so only the first crossing creates the alert.
  select p.budget_eur,p.client_id,p.title
    into v_budget,v_client_id,v_project_title
  from public.projects p where p.id=new.project_id for update;

  if v_budget is null or v_budget<=0 then return new; end if;

  select coalesce(sum(e.amount_eur),0) into v_total
  from public.project_expenses e where e.project_id=new.project_id;

  if v_total>v_budget and (v_total-new.amount_eur)<=v_budget then
    select q.contractor_id into v_contractor_id from public.quotes q
    where q.project_id=new.project_id and q.status='accepted'
    order by q.created_at desc limit 1;

    perform private.create_renova_notification(
      v_client_id,new.project_id,'project_budget_exceeded',
      'Dosegnut je rizik prekoračenja budžeta',
      'Evidentirani troškovi prešli su početni budžet projekta "'||coalesce(v_project_title,'Renovacija')||
      '" za '||to_char(v_total-v_budget,'FM999999990D00')||' EUR. Provjeri troškove i dogovoreni opseg.'
    );
    perform private.create_renova_notification(
      v_contractor_id,new.project_id,'project_budget_exceeded',
      'Troškovi projekta prešli su početni budžet',
      'Evidentirani troškovi projekta "'||coalesce(v_project_title,'Renovacija')||
      '" prešli su početni budžet. Uskladi stanje i razgovaraj s klijentom prije novih radova.'
    );
  end if;
  return new;
end;
$$;

drop trigger if exists notify_project_budget_overrun on public.project_expenses;
create trigger notify_project_budget_overrun
after insert on public.project_expenses
for each row execute function private.notify_project_budget_overrun();

create or replace function private.notify_milestone_dispute_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_client_id uuid;
  v_contractor_id uuid;
  v_project_title text;
begin
  select p.client_id,p.title,m.contractor_id
    into v_client_id,v_project_title,v_contractor_id
  from public.projects p
  join public.project_payment_milestones m on m.project_id=p.id
  where p.id=new.project_id and m.id=new.milestone_id;

  if tg_op='INSERT' then
    perform private.create_renova_notification(
      v_contractor_id,new.project_id,'milestone_dispute_opened',
      'Otvoren je prigovor na fazu plaćanja',
      'Klijent je otvorio prigovor na fazu plaćanja u projektu "'||coalesce(v_project_title,'Renovacija')||'". Pregledaj opis i priložene dokaze.'
    );
  elsif old.status is distinct from new.status and new.status in ('responded','resolved') then
    if new.status='responded' then
      perform private.create_renova_notification(
        v_client_id,new.project_id,'milestone_dispute_responded',
        'Izvođač je odgovorio na prigovor',
        'Izvođač je odgovorio na tvoj prigovor u projektu "'||coalesce(v_project_title,'Renovacija')||'".'
      );
    else
      perform private.create_renova_notification(
        v_client_id,new.project_id,'milestone_dispute_resolved',
        'Status prigovora je ažuriran',
        'Administrator je evidentirao odluku o prigovoru u projektu "'||coalesce(v_project_title,'Renovacija')||'".'
      );
      perform private.create_renova_notification(
        v_contractor_id,new.project_id,'milestone_dispute_resolved',
        'Status prigovora je ažuriran',
        'Administrator je evidentirao odluku o prigovoru u projektu "'||coalesce(v_project_title,'Renovacija')||'".'
      );
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists notify_milestone_dispute_activity on public.project_milestone_disputes;
create trigger notify_milestone_dispute_activity
after insert or update of status on public.project_milestone_disputes
for each row execute function private.notify_milestone_dispute_activity();

revoke all on function private.notify_quote_activity() from public,anon,authenticated;
revoke all on function private.notify_change_order_activity() from public,anon,authenticated;
revoke all on function private.notify_task_milestones() from public,anon,authenticated;
revoke all on function private.notify_project_budget_overrun() from public,anon,authenticated;
revoke all on function private.notify_milestone_dispute_activity() from public,anon,authenticated;
