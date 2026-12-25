-- Store a safe public snapshot of the completed work context on each verified review.
alter table public.contractor_reviews
  add column if not exists project_city text,
  add column if not exists project_type text,
  add column if not exists completion_confirmed_at timestamptz;

create or replace function private.capture_verified_review_context()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  project_row record;
begin
  select p.client_id, p.status, p.city, p.property_type
    into project_row
  from public.projects p
  where p.id = new.project_id
  for share;

  if not found
     or project_row.client_id is distinct from new.client_id
     or project_row.status is distinct from 'completed'::public.project_status
     or not exists (
       select 1 from public.quotes q
       where q.project_id = new.project_id
         and q.contractor_id = new.contractor_id
         and q.status = 'accepted'
     ) then
    raise exception 'Recenziju je moguće objaviti samo za dovršen projekt s prihvaćenom ponudom.';
  end if;

  new.project_city := left(coalesce(project_row.city, ''), 100);
  new.project_type := left(coalesce(project_row.property_type, ''), 80);
  new.completion_confirmed_at := coalesce(new.completion_confirmed_at, now());
  return new;
end;
$$;
revoke all on function private.capture_verified_review_context() from public, anon, authenticated;

drop trigger if exists capture_verified_review_context on public.contractor_reviews;
create trigger capture_verified_review_context
before insert on public.contractor_reviews
for each row execute function private.capture_verified_review_context();

-- Keep the verification evidence immutable after publication.
create or replace function private.prevent_review_evidence_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.project_id is distinct from old.project_id
     or new.client_id is distinct from old.client_id
     or new.contractor_id is distinct from old.contractor_id
     or new.project_city is distinct from old.project_city
     or new.project_type is distinct from old.project_type
     or new.completion_confirmed_at is distinct from old.completion_confirmed_at then
    raise exception 'Podaci koji potvrđuju dovršeni projekt ne mogu se mijenjati nakon objave recenzije.';
  end if;
  return new;
end;
$$;
-- Backfill safe project context for existing reviews without exposing project titles or client data.
update public.contractor_reviews r
set project_city = left(coalesce(p.city, ''), 100),
    project_type = left(coalesce(p.property_type, ''), 80),
    completion_confirmed_at = coalesce(r.created_at, now())
from public.projects p
where p.id = r.project_id
  and (r.project_city is null or r.project_type is null or r.completion_confirmed_at is null);

-- Install immutability after the one-time context backfill above.
drop trigger if exists prevent_review_evidence_changes on public.contractor_reviews;
create trigger prevent_review_evidence_changes
before update on public.contractor_reviews
for each row execute function private.prevent_review_evidence_changes();

