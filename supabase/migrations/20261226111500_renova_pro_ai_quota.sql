-- Isolated Pro AI preview only. Do not apply to a live project as a launch step.
create table if not exists renova_private.pro_ai_attempts (
  contractor_id uuid primary key references auth.users(id) on delete cascade,
  utc_day date not null,
  attempts integer not null check (attempts between 1 and 8)
);
revoke all on renova_private.pro_ai_attempts from public, anon, authenticated;
create or replace function public.reserve_renova_pro_ai_attempt()
returns text language plpgsql volatile security definer set search_path = '' as $$
declare
  actor uuid := (select auth.uid());
  current_utc_day date := (pg_catalog.timezone('UTC', now()))::date;
  next_count integer;
begin
  if actor is null or not public.has_contractor_pro() then return 'denied'; end if;
  insert into renova_private.pro_ai_attempts as q (contractor_id, utc_day, attempts)
  values (actor, current_utc_day, 1)
  on conflict (contractor_id) do update
    set utc_day=excluded.utc_day,
        attempts=case when q.utc_day=excluded.utc_day then q.attempts+1 else 1 end
    where q.utc_day<excluded.utc_day or (q.utc_day=excluded.utc_day and q.attempts<8)
  returning attempts into next_count;
  return case when next_count is null then 'limit' else 'ok' end;
end;
$$;
revoke execute on function public.reserve_renova_pro_ai_attempt() from public, anon;
grant execute on function public.reserve_renova_pro_ai_attempt() to authenticated;
