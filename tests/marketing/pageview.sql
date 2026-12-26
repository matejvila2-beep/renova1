\set ON_ERROR_STOP on
begin;
create role anon;
create role authenticated;
create table public.site_pageviews (session_id uuid not null,path text not null,referrer_host text,device_type text);
alter table public.site_pageviews enable row level security;
grant insert on public.site_pageviews to anon,authenticated;
create policy historical_insert on public.site_pageviews for insert to anon,authenticated with check (true);
\ir ../../supabase/migrations/20261226004400_restrict_pageview_routes.sql

set local role anon;
insert into public.site_pageviews (session_id,path) values ('a1133d54-155c-43f1-b1aa-db6f607a8847','/izvodac/profil'),('a1133d54-155c-43f1-b1aa-db6f607a8847','/kalkulator');
do $$
begin
  begin
    insert into public.site_pageviews (session_id,path) values ('a1133d54-155c-43f1-b1aa-db6f607a8847','/projekt/a1133d54-155c-43f1-b1aa-db6f607a8847');
    raise exception 'raw project path unexpectedly accepted';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
set local role authenticated;
do $$
begin
  begin
    insert into public.site_pageviews (session_id,path) values ('a1133d54-155c-43f1-b1aa-db6f607a8847','/dashboard');
    raise exception 'account path unexpectedly accepted';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.site_pageviews)<>2 then raise exception 'unexpected row count';end if;
end $$;
rollback;
