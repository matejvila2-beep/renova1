-- Preview migration: inactive until explicitly enabled in an isolated database.
-- Requires the quotes schema and trusted Stripe-backed has_contractor_pro().
do $$
begin
  if to_regclass('public.quotes') is null or to_regprocedure('public.has_contractor_pro()') is null then
    raise exception 'RENOVA quote schema and billing entitlement RPC are required';
  end if;
end $$;

create schema if not exists renova_private;
create table if not exists renova_private.quote_quota_config (
  singleton boolean primary key default true check(singleton),
  enabled boolean not null default false
);
insert into renova_private.quote_quota_config(singleton) values(true) on conflict do nothing;
create table if not exists renova_private.quote_monthly_usage (
  contractor_id uuid references public.profiles(id) on delete cascade,
  month_start date not null,
  used integer not null check(used >= 0),
  primary key (contractor_id, month_start)
);
alter table renova_private.quote_monthly_usage enable row level security;
alter table renova_private.quote_quota_config enable row level security;
revoke all on renova_private.quote_quota_config, renova_private.quote_monthly_usage from public, anon, authenticated;

-- Called by the database owner only. Seeds already-sent quotes in the current
-- calendar month before enabling. The table lock serializes with quote inserts.
create or replace function renova_private.enable_quote_quota()
returns void language plpgsql security definer set search_path = '' as $$
declare m date := date_trunc('month', pg_catalog.now() at time zone 'Europe/Zagreb')::date;
begin
  lock table public.quotes in share row exclusive mode;
  insert into renova_private.quote_monthly_usage as u(contractor_id,month_start,used)
    select contractor_id, m, count(*)::integer from public.quotes
     where created_at >= (m::timestamp at time zone 'Europe/Zagreb')
       and created_at < ((m + interval '1 month') at time zone 'Europe/Zagreb')
     group by contractor_id
    on conflict(contractor_id,month_start) do update set used=greatest(u.used,excluded.used);
  update renova_private.quote_quota_config set enabled=true where singleton;
end $$;
revoke all on function renova_private.enable_quote_quota() from public, anon, authenticated;

create or replace function renova_private.count_new_sent_quote()
returns trigger language plpgsql security definer set search_path = '' as $$
declare m date := date_trunc('month', pg_catalog.now() at time zone 'Europe/Zagreb')::date;
declare ceiling integer := 3;
begin
  if not exists(select 1 from renova_private.quote_quota_config where singleton and enabled) then return new; end if;
  -- Existing RLS decides who can submit, and the trusted billing RPC decides
  -- Pro. We intentionally do not use client-controlled timestamps or claims.
  if new.status <> 'sent' then
    raise exception using errcode='23514', message='RENOVA_NEW_QUOTE_MUST_BE_SENT';
  end if;
  if auth.uid() = new.contractor_id and public.has_contractor_pro() then ceiling := 30; end if;
  insert into renova_private.quote_monthly_usage as u(contractor_id,month_start,used)
    values(new.contractor_id,m,1)
  on conflict(contractor_id,month_start) do update
    set used=u.used+1 where u.used<ceiling;
  if not found then
    raise exception using errcode='P0001', message='RENOVA_QUOTE_MONTHLY_LIMIT',
      detail=ceiling::text;
  end if;
  return new;
end $$;
revoke all on function renova_private.count_new_sent_quote() from public, anon, authenticated;
drop trigger if exists zz_renova_quote_monthly_quota on public.quotes;
create trigger zz_renova_quote_monthly_quota
  after insert on public.quotes for each row execute function renova_private.count_new_sent_quote();

-- Own-account read only: supports the upgrade hint without leaking quote usage.
create or replace function public.my_quote_quota()
returns table(enabled boolean, used integer, monthly_limit integer, resets_at timestamptz)
language sql stable security definer set search_path = '' as $$
  with period as (select date_trunc('month', pg_catalog.now() at time zone 'Europe/Zagreb')::date as first_day)
  select c.enabled, coalesce(u.used,0), case when public.has_contractor_pro() then 30 else 3 end,
    ((p.first_day + interval '1 month') at time zone 'Europe/Zagreb')
  from period p cross join renova_private.quote_quota_config c
  left join renova_private.quote_monthly_usage u on u.contractor_id=auth.uid() and u.month_start=p.first_day
  where c.singleton and exists(select 1 from public.profiles pr where pr.id=auth.uid() and pr.role::text='contractor');
$$;
revoke all on function public.my_quote_quota() from public, anon;
grant execute on function public.my_quote_quota() to authenticated;
