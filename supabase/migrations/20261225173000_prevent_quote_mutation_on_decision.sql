-- Clients may accept or reject a sent quote, but cannot rewrite its commercial
-- terms or reassign it while making that decision.
create or replace function public.prevent_quote_decision_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id
     or new.project_id is distinct from old.project_id
     or new.contractor_id is distinct from old.contractor_id
     or new.total_eur is distinct from old.total_eur
     or new.description is distinct from old.description
     or new.valid_until is distinct from old.valid_until
     or new.created_at is distinct from old.created_at then
    raise exception 'Pri odluci o ponudi nije dopušteno mijenjati sadržaj ponude.';
  end if;
  if old.status <> 'sent' or new.status not in ('accepted','rejected') then
    raise exception 'Dopušteno je samo prihvatiti ili odbiti poslanu ponudu.';
  end if;
  return new;
end;
$$;

drop trigger if exists prevent_quote_decision_mutation on public.quotes;
create trigger prevent_quote_decision_mutation
before update on public.quotes
for each row execute function public.prevent_quote_decision_mutation();
